export const BOTTOM_THRESHOLD = 80;

export function isAtChatBottom(scrollTop: number, scrollHeight: number, clientHeight: number) {
  return scrollHeight - scrollTop - clientHeight <= BOTTOM_THRESHOLD;
}

export function shouldFollowMessages(initial: boolean, atBottom: boolean, sending: boolean) {
  return initial || atBottom || sending;
}