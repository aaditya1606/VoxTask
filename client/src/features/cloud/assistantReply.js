export function splitReplyEmphasis(reply) {
  return reply.split(/\*\*([^\s*](?:[^*\r\n]*[^\s*])?)\*\*/u);
}
