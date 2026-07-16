require('dotenv').config();

const fs = require('fs');
const path = require('path');
const amqp = require('amqplib');
const { fileQueuePath } = require('../../shared/messaging');

const dataDir = path.join(__dirname, '..', 'data');
const logPath = path.join(dataDir, 'notifications.json');

function appendNotification(message) {
  fs.mkdirSync(dataDir, { recursive: true });
  const current = fs.existsSync(logPath) ? JSON.parse(fs.readFileSync(logPath, 'utf8')) : [];
  current.push(message);
  fs.writeFileSync(logPath, JSON.stringify(current, null, 2));
}

async function start() {
  if (process.env.QUEUE_DRIVER === 'file') {
    return startFileQueueConsumer();
  }

  const queueName = process.env.QUEUE_NAME || 'enrollment.notifications';
  const rabbitUrl = process.env.RABBITMQ_URL || 'amqp://localhost';
  const connection = await amqp.connect(rabbitUrl);
  const channel = await connection.createChannel();

  await channel.assertQueue(queueName, { durable: true });
  console.log(`Notification Service waiting for messages from "${queueName}"`);

  channel.consume(queueName, (rawMessage) => {
    if (!rawMessage) {
      return;
    }

    const message = JSON.parse(rawMessage.content.toString());
    console.log('Notification consumed:', message);
    appendNotification({ ...message, consumedAt: new Date().toISOString() });
    channel.ack(rawMessage);
  });
}

function startFileQueueConsumer() {
  let processedLines = 0;
  console.log(`Notification Service watching file queue: ${fileQueuePath}`);

  setInterval(() => {
    if (!fs.existsSync(fileQueuePath)) {
      return;
    }

    const lines = fs.readFileSync(fileQueuePath, 'utf8').split(/\r?\n/).filter(Boolean);
    const pending = lines.slice(processedLines);
    processedLines = lines.length;

    for (const line of pending) {
      const message = JSON.parse(line);
      console.log('Notification consumed:', message);
      appendNotification({ ...message, consumedAt: new Date().toISOString() });
    }
  }, 1000);
}

start().catch((error) => {
  console.error('Notification Service failed to start:', error.message);
  process.exit(1);
});
