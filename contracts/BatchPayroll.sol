// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

interface IStreamRouterForBatch {
    function createStream(
        address recipient,
        uint256 amountPerPeriod,
        uint256 periodSeconds,
        uint256 totalDeposit,
        uint256 gracePeriodSeconds
    ) external returns (uint256 streamId);
}

contract BatchPayroll is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    uint256 public constant MAX_BATCH = 200;

    IERC20 public immutable musd;
    IStreamRouterForBatch public immutable streamRouter;

    event PaymentFailed(address indexed recipient, bytes reason);
    event BatchDisbursed(uint256 successCount, uint256 failCount);
    event BatchStreamsCreated(uint256 successCount, uint256 failCount);

    error BatchTooLarge();
    error ArrayLengthMismatch();

    struct StreamParams {
        address recipient;
        uint256 amountPerPeriod;
        uint256 periodSeconds;
        uint256 totalDeposit;
        uint256 gracePeriodSeconds;
    }

    constructor(address _musd, address _streamRouter, address _owner) Ownable(_owner) {
        require(_musd != address(0), "BatchPayroll: zero musd");
        require(_streamRouter != address(0), "BatchPayroll: zero router");
        musd = IERC20(_musd);
        streamRouter = IStreamRouterForBatch(_streamRouter);
    }

    /// Mode A: one-shot MUSD transfers to multiple recipients
    function disburseBatch(
        address[] calldata recipients,
        uint256[] calldata amounts
    ) external nonReentrant {
        if (recipients.length > MAX_BATCH) revert BatchTooLarge();
        if (recipients.length != amounts.length) revert ArrayLengthMismatch();

        uint256 total = 0;
        for (uint256 i = 0; i < amounts.length; i++) {
            total += amounts[i];
        }

        musd.safeTransferFrom(msg.sender, address(this), total);

        uint256 successCount = 0;
        uint256 failCount = 0;

        for (uint256 i = 0; i < recipients.length; i++) {
            if (recipients[i] == address(0) || amounts[i] == 0) {
                emit PaymentFailed(recipients[i], abi.encodePacked("invalid params"));
                failCount++;
                continue;
            }
            try this._safeTransfer(recipients[i], amounts[i]) {
                successCount++;
            } catch (bytes memory reason) {
                emit PaymentFailed(recipients[i], reason);
                failCount++;
                // Return failed amount to sender
                musd.safeTransfer(msg.sender, amounts[i]);
            }
        }

        emit BatchDisbursed(successCount, failCount);
    }

    /// Mode B: create N recurring streams in one tx
    function createStreamBatch(StreamParams[] calldata params) external nonReentrant {
        if (params.length > MAX_BATCH) revert BatchTooLarge();

        uint256 total = 0;
        for (uint256 i = 0; i < params.length; i++) {
            total += params[i].totalDeposit;
        }

        musd.safeTransferFrom(msg.sender, address(this), total);
        musd.forceApprove(address(streamRouter), total);

        uint256 successCount = 0;
        uint256 failCount = 0;

        for (uint256 i = 0; i < params.length; i++) {
            try streamRouter.createStream(
                params[i].recipient,
                params[i].amountPerPeriod,
                params[i].periodSeconds,
                params[i].totalDeposit,
                params[i].gracePeriodSeconds
            ) {
                successCount++;
            } catch (bytes memory reason) {
                emit PaymentFailed(params[i].recipient, reason);
                failCount++;
                // Refund this stream's deposit to caller
                musd.safeTransfer(msg.sender, params[i].totalDeposit);
            }
        }

        // Clear residual approval
        musd.forceApprove(address(streamRouter), 0);

        emit BatchStreamsCreated(successCount, failCount);
    }

    /// Called via try/catch to isolate transfer failures
    function _safeTransfer(address recipient, uint256 amount) external {
        require(msg.sender == address(this), "BatchPayroll: internal only");
        musd.safeTransfer(recipient, amount);
    }
}
