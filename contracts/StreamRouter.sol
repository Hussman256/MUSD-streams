// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "./interfaces/IVaultAdapter.sol";
import "./interfaces/IMEZOTier.sol";

contract StreamRouter is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    // ── Constants ───────────────────────────────────────────────────────────
    uint256 public constant DEFAULT_FEE_BPS = 10;       // 0.10%
    uint256 public constant DISCOUNT_FEE_BPS = 5;       // 0.05% (50% off)
    uint256 public constant BPS_DENOMINATOR = 10_000;
    uint256 public constant MIN_PERIOD = 60;             // no sub-minute streams
    uint256 public constant DEFAULT_GRACE_PERIOD = 7 days;

    // ── State ────────────────────────────────────────────────────────────────
    IERC20 public immutable musd;
    IVaultAdapter public immutable vaultAdapter;
    IMEZOTier public immutable mezotier;

    uint256 public nextStreamId;
    uint256 public accumulatedFees;

    struct Stream {
        address sender;
        address recipient;
        uint256 amountPerPeriod;
        uint256 periodSeconds;
        uint256 startTime;
        uint256 endTime;
        uint256 lastPulledAt;
        uint256 gracePeriodSeconds;
        uint256 smusdShares;
        uint256 missedPulls;
        bool    active;
        bool    paused;
    }

    mapping(uint256 => Stream) public streams;

    // ── Events ───────────────────────────────────────────────────────────────
    event StreamCreated(
        uint256 indexed streamId,
        address indexed sender,
        address indexed recipient,
        uint256 amountPerPeriod,
        uint256 periodSeconds
    );
    event PullExecuted(uint256 indexed streamId, uint256 amount, uint256 fee, uint256 timestamp);
    event StreamCancelled(uint256 indexed streamId, uint256 returnedAmount);
    event StreamPaused(uint256 indexed streamId);
    event StreamResumed(uint256 indexed streamId);

    // ── Errors ───────────────────────────────────────────────────────────────
    error TooEarly();
    error NotActive();
    error NotSender();
    error InvalidParams();
    error StreamPausedErr();

    // ── Constructor ──────────────────────────────────────────────────────────
    constructor(
        address _musd,
        address _vaultAdapter,
        address _mezotier,
        address _owner
    ) Ownable(_owner) {
        require(_musd != address(0), "StreamRouter: zero musd");
        require(_vaultAdapter != address(0), "StreamRouter: zero vault");
        musd = IERC20(_musd);
        vaultAdapter = IVaultAdapter(_vaultAdapter);
        mezotier = IMEZOTier(_mezotier);
    }

    // ── External: create ─────────────────────────────────────────────────────
    function createStream(
        address recipient,
        uint256 amountPerPeriod,
        uint256 periodSeconds,
        uint256 totalDeposit,
        uint256 gracePeriodSeconds
    ) external nonReentrant returns (uint256 streamId) {
        if (recipient == address(0) || amountPerPeriod == 0) revert InvalidParams();
        if (periodSeconds < MIN_PERIOD) revert InvalidParams();
        if (totalDeposit < amountPerPeriod) revert InvalidParams();
        if (gracePeriodSeconds == 0) gracePeriodSeconds = DEFAULT_GRACE_PERIOD;

        // Pull MUSD from sender → approve → deposit into vault
        musd.safeTransferFrom(msg.sender, address(this), totalDeposit);
        musd.forceApprove(address(vaultAdapter), totalDeposit);
        uint256 shares = vaultAdapter.deposit(totalDeposit);

        streamId = nextStreamId++;
        streams[streamId] = Stream({
            sender: msg.sender,
            recipient: recipient,
            amountPerPeriod: amountPerPeriod,
            periodSeconds: periodSeconds,
            startTime: block.timestamp,
            endTime: 0,
            lastPulledAt: block.timestamp,
            gracePeriodSeconds: gracePeriodSeconds,
            smusdShares: shares,
            missedPulls: 0,
            active: true,
            paused: false
        });

        emit StreamCreated(streamId, msg.sender, recipient, amountPerPeriod, periodSeconds);
    }

    // ── External: pull ───────────────────────────────────────────────────────
    function pull(uint256 streamId) external nonReentrant {
        Stream storage s = streams[streamId];
        if (!s.active) revert NotActive();

        // Grace period starts after a full period elapses without a pull
        if (block.timestamp > s.lastPulledAt + s.periodSeconds + s.gracePeriodSeconds) {
            _cancel(streamId, s);
            return;
        }

        // Paused streams: increment missed pulls, grace clock keeps running
        if (s.paused) {
            s.missedPulls++;
            return;
        }

        // Enforce period
        if (block.timestamp < s.lastPulledAt + s.periodSeconds) revert TooEarly();

        // Compute shares needed before redeeming
        uint256 sharesToRedeem = vaultAdapter.previewWithdraw(s.amountPerPeriod);

        // Redeem MUSD from vault into this contract
        uint256 received = vaultAdapter.redeemForAmount(s.amountPerPeriod, address(this));

        // Apply fee (discount for veMEZO holders)
        uint256 feeBps = (address(mezotier) != address(0) && mezotier.hasDiscount(s.sender))
            ? DISCOUNT_FEE_BPS
            : DEFAULT_FEE_BPS;
        uint256 fee = (received * feeBps) / BPS_DENOMINATOR;
        uint256 netAmount = received - fee;

        accumulatedFees += fee;

        musd.safeTransfer(s.recipient, netAmount);

        // Deduct shares used for this payment
        if (sharesToRedeem > s.smusdShares) sharesToRedeem = s.smusdShares;
        s.smusdShares -= sharesToRedeem;

        s.lastPulledAt = block.timestamp;
        s.missedPulls = 0;

        // Auto-cancel if no shares remain
        if (s.smusdShares == 0) {
            s.active = false;
            emit StreamCancelled(streamId, 0);
            return;
        }

        emit PullExecuted(streamId, netAmount, fee, block.timestamp);
    }

    // ── External: cancel ─────────────────────────────────────────────────────
    function cancelStream(uint256 streamId) external nonReentrant {
        Stream storage s = streams[streamId];
        if (!s.active) revert NotActive();
        if (s.sender != msg.sender) revert NotSender();
        _cancel(streamId, s);
    }

    // ── External: pause / resume ─────────────────────────────────────────────
    function pauseStream(uint256 streamId) external {
        Stream storage s = streams[streamId];
        if (!s.active) revert NotActive();
        if (s.sender != msg.sender) revert NotSender();
        s.paused = true;
        emit StreamPaused(streamId);
    }

    function resumeStream(uint256 streamId) external {
        Stream storage s = streams[streamId];
        if (!s.active) revert NotActive();
        if (s.sender != msg.sender) revert NotSender();
        s.paused = false;
        s.lastPulledAt = block.timestamp; // reset grace clock on resume
        emit StreamResumed(streamId);
    }

    // ── External: fee collection ─────────────────────────────────────────────
    function collectFees() external onlyOwner nonReentrant {
        uint256 amount = accumulatedFees;
        accumulatedFees = 0;
        musd.safeTransfer(owner(), amount);
    }

    // ── View ─────────────────────────────────────────────────────────────────
    function getStream(uint256 streamId) external view returns (Stream memory) {
        return streams[streamId];
    }

    // ── Internal ─────────────────────────────────────────────────────────────
    function _cancel(uint256 streamId, Stream storage s) internal {
        uint256 shares = s.smusdShares;
        s.active = false;
        s.smusdShares = 0;

        uint256 returned = 0;
        if (shares > 0) {
            returned = vaultAdapter.redeemAll(shares, s.sender);
        }

        emit StreamCancelled(streamId, returned);
    }
}
