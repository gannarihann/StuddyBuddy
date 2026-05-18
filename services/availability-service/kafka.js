const { Kafka } = require("kafkajs");
require("dotenv").config();

let kafkaEnabled = false;
let producer = null;

function loadKafkaConfig() {
  const brokers = process.env.KAFKA_BROKERS?.trim();
  const username = process.env.KAFKA_USERNAME?.trim();
  const password = process.env.KAFKA_PASSWORD?.trim();

  if (!brokers || !username || !password) {
    console.warn(
      "[availability-service] Kafka disabled: set KAFKA_BROKERS, KAFKA_USERNAME, and KAFKA_PASSWORD to enable events"
    );
    return null;
  }

  const brokerList = brokers
    .split(",")
    .map((b) => b.trim())
    .filter(Boolean);

  if (brokerList.length === 0) {
    console.warn("[availability-service] Kafka disabled: no valid brokers in KAFKA_BROKERS");
    return null;
  }

  return { brokerList, username, password };
}

const kafkaConfig = loadKafkaConfig();

if (kafkaConfig) {
  const kafka = new Kafka({
    clientId: "availability-service",
    brokers: kafkaConfig.brokerList,
    ssl: true,
    sasl: {
      mechanism: "plain",
      username: kafkaConfig.username,
      password: kafkaConfig.password,
    },
    retry: {
      initialRetryTime: 300,
      retries: 8,
      maxRetryTime: 30000,
      multiplier: 2,
    },
  });

  producer = kafka.producer();
}

const connectProducer = async () => {
  if (!producer) {
    return;
  }

  let retries = 5;

  while (retries > 0) {
    try {
      await producer.connect();
      kafkaEnabled = true;
      console.log("Kafka producer connected (availability-service)");
      return;
    } catch (err) {
      retries -= 1;
      console.warn(
        `[availability-service] Kafka connect failed (${retries} retries left):`,
        err.message
      );
      await new Promise((res) => setTimeout(res, 3000));
    }
  }

  console.warn("[availability-service] Kafka unavailable; availability CRUD will continue without events");
};

const disconnectProducer = async () => {
  if (!producer || !kafkaEnabled) {
    return;
  }

  try {
    await producer.disconnect();
    kafkaEnabled = false;
    console.log("Kafka producer disconnected (availability-service)");
  } catch (err) {
    console.error("[availability-service] Error disconnecting Kafka producer:", err.message);
  }
};

const publishAvailabilityEvent = async (eventType, data) => {
  if (!producer || !kafkaEnabled) {
    return null;
  }

  const message = {
    eventName: eventType,
    timestamp: new Date().toISOString(),
    producerService: "availability-service",
    correlationId: data.userId || "system",
    payload: data,
  };

  try {
    await producer.send({
      topic: "study-events",
      messages: [
        {
          key: data.userId || "availability-event",
          value: JSON.stringify(message),
        },
      ],
    });
    return message;
  } catch (err) {
    console.error(`[availability-service] Kafka publish failed (${eventType}):`, err.message);
    return null;
  }
};

const initKafka = connectProducer;
const closeKafka = disconnectProducer;

module.exports = {
  initKafka,
  closeKafka,
  publishAvailabilityEvent,
};
