import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from './prisma';
import type { Channel } from './constants';

type Db = PrismaClient | Prisma.TransactionClient;

export type OutgoingMessage = {
  stationId: string;
  channel: Channel;
  recipient: string;
  subject?: string | null;
  body: string;
  inspectionId?: string | null;
  reminderId?: string | null;
};

/**
 * Email/SMS sending. In the MVP it is simulated: written to the server console and the
 * OutboundMessage table. In production, plug a provider in here (SMTP/Resend, Twilio…).
 */
export async function sendMessage(msg: OutgoingMessage, db: Db = prisma) {
  const line = '─'.repeat(60);
  console.log(
    [
      '',
      line,
      `📨 [${msg.channel}] → ${msg.recipient}`,
      msg.subject ? `Subject: ${msg.subject}` : null,
      line,
      msg.body,
      line,
      '',
    ]
      .filter((x) => x !== null)
      .join('\n'),
  );

  return db.outboundMessage.create({
    data: {
      stationId: msg.stationId,
      channel: msg.channel,
      recipient: msg.recipient,
      subject: msg.subject ?? null,
      body: msg.body,
      inspectionId: msg.inspectionId ?? null,
      reminderId: msg.reminderId ?? null,
    },
  });
}
