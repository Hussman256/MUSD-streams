import { BigInt, Bytes } from "@graphprotocol/graph-ts";
import {
  StreamCreated,
  PullExecuted,
  StreamCancelled,
  StreamPaused,
  StreamResumed,
} from "../generated/StreamRouter/StreamRouter";
import { Stream, PullEvent, CancelEvent } from "../generated/schema";

export function handleStreamCreated(event: StreamCreated): void {
  const id = event.params.streamId.toString();
  const stream = new Stream(id);
  stream.streamId = event.params.streamId;
  stream.sender = event.params.sender;
  stream.recipient = event.params.recipient;
  stream.amountPerPeriod = event.params.amountPerPeriod;
  stream.periodSeconds = event.params.periodSeconds;
  stream.startTime = event.block.timestamp;
  stream.endTime = BigInt.fromI32(0);
  stream.gracePeriodSeconds = BigInt.fromI32(604800); // 7 days default
  stream.active = true;
  stream.paused = false;
  stream.createdAt = event.block.timestamp;
  stream.lastPulledAt = event.block.timestamp;
  stream.totalPulled = BigInt.fromI32(0);
  stream.save();
}

export function handlePullExecuted(event: PullExecuted): void {
  const streamId = event.params.streamId.toString();
  const stream = Stream.load(streamId);
  if (!stream) return;

  stream.lastPulledAt = event.params.timestamp;
  stream.totalPulled = stream.totalPulled.plus(event.params.amount);
  stream.save();

  const pullId = event.transaction.hash.toHex() + "-" + event.logIndex.toString();
  const pull = new PullEvent(pullId);
  pull.stream = streamId;
  pull.amount = event.params.amount;
  pull.fee = event.params.fee;
  pull.timestamp = event.params.timestamp;
  pull.txHash = event.transaction.hash;
  pull.save();
}

export function handleStreamCancelled(event: StreamCancelled): void {
  const streamId = event.params.streamId.toString();
  const stream = Stream.load(streamId);
  if (!stream) return;

  stream.active = false;
  stream.save();

  const cancelId = event.transaction.hash.toHex() + "-" + event.logIndex.toString();
  const cancel = new CancelEvent(cancelId);
  cancel.stream = streamId;
  cancel.returnedAmount = event.params.returnedAmount;
  cancel.timestamp = event.block.timestamp;
  cancel.txHash = event.transaction.hash;
  cancel.save();
}

export function handleStreamPaused(event: StreamPaused): void {
  const stream = Stream.load(event.params.streamId.toString());
  if (!stream) return;
  stream.paused = true;
  stream.save();
}

export function handleStreamResumed(event: StreamResumed): void {
  const stream = Stream.load(event.params.streamId.toString());
  if (!stream) return;
  stream.paused = false;
  stream.save();
}
