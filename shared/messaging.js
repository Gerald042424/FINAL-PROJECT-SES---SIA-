const amqp = require('amqplib');
const fs = require('fs');
const path = require('path');

const fileQueuePath = path.join(__dirname, '..', 'notification-service', 'data', 'file-queue.jsonl');

async function publishMessage(type, payload) {
  const message = { type, payload, createdAt: new Date().toISOString() };

  if (process.env.QUEUE_DRIVER === 'file') {
    fs.mkdirSync(path.dirname(fileQueuePath), { recursive: true });
    fs.appendFileSync(fileQueuePath, `${JSON.stringify(message)}\n`);
    return;
  }

  const queueName = process.env.QUEUE_NAME || 'enrollment.notifications';
  const rabbitUrl = process.env.RABBITMQ_URL || 'amqp://localhost';
  const connection = await amqp.connect(rabbitUrl);
  const channel = await connection.createChannel();

  await channel.assertQueue(queueName, { durable: true });
  channel.sendToQueue(
    queueName,
    Buffer.from(JSON.stringify(message)),
    { persistent: true }
  );

  await channel.close();
  await connection.close();
}

module.exports = { fileQueuePath, publishMessage };
