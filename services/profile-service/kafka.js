const { Kafka } = require("kafkajs");

// ============================================
// VALIDATE REQUIRED AIVEN CONFIGURATION
// ============================================
const validateKafkaConfig = () => {
  const brokers = process.env.KAFKA_BROKERS?.trim();
  const username = process.env.KAFKA_USERNAME?.trim();
  const password = process.env.KAFKA_PASSWORD?.trim();

  if (!brokers) {
    throw new Error(
      "KAFKA_BROKERS environment variable is required (comma-separated: host1:9092,host2:9092)"
    );
  }

  if (!username || !password) {
    throw new Error(
      "KAFKA_USERNAME and KAFKA_PASSWORD environment variables are required for Aiven"
    );
  }

  return { brokers, username, password };
};

let kafkaEnabled = false;
let producer = null;

try {
  const { brokers: brokerString, username, password } = validateKafkaConfig();
  const brokers = brokerString
    .split(",")
    .map((b) => b.trim())
    .filter(Boolean);

  if (brokers.length === 0) {
    throw new Error("No valid brokers found after parsing KAFKA_BROKERS");
  }

  const kafka = new Kafka({
    clientId: "profile-service",
    brokers,
    ssl: true,
    sasl: {
      mechanism: "plain",
      username,
      password,
    },
    retry: {
      initialRetryTime: 300,
      retries: 8,
      maxRetryTime: 30000,
      multiplier: 2,
    },
  });

  producer = kafka.producer();
} catch (err) {
  console.warn("[profile-service] Kafka disabled:", err.message);
}

// ============================================
// PRODUCER CONNECTION
// ============================================
async function connectKafka() {
  if (!producer) {
    return;
  }

  let retries = 5;

  while (retries > 0) {
    try {
      await producer.connect();
      kafkaEnabled = true;
      console.log("Kafka producer connected (profile-service)");
      return;
    } catch (err) {
      retries -= 1;
      console.warn(
        `[profile-service] Kafka connect failed (${retries} retries left):`,
        err.message
      );
      await new Promise((res) => setTimeout(res, 3000));
    }
  }

  console.warn("[profile-service] Kafka unavailable; profile updates will persist without events");
}

// ============================================
// SEND EVENT
// ============================================
async function sendEvent(eventName, payload) {
  if (!producer || !kafkaEnabled) {
    return;
  }

  const message = {
    eventName,
    event: eventName,
    timestamp: new Date().toISOString(),
    service: "profile-service",
    producerService: "profile-service",
    correlationId: payload.userId || "system",
    payload,
  };

  try {
    await producer.send({
      topic: "study-events",
      messages: [{ value: JSON.stringify(message) }],
    });
  } catch (err) {
    console.error(`[profile-service] Kafka publish failed (${eventName}):`, err.message);
  }
}

// ============================================
// DISCONNECT PRODUCER
// ============================================
async function disconnectKafka() {
  if (!producer || !kafkaEnabled) {
    return;
  }

  try {
    await producer.disconnect();
    kafkaEnabled = false;
    console.log("Kafka producer disconnected (profile-service)");
  } catch (err) {
    console.error("[profile-service] Error disconnecting Kafka producer:", err.message);
  }
}

module.exports = { producer, connectKafka, disconnectKafka, sendEvent };