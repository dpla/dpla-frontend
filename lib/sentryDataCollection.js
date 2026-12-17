// Passed as dataCollection to every Sentry.init call
const IDENTIFYING_KEYS = ["forwarded", "-ip", "remote-", "via", "-user"];

const SENTRY_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: {
    request: { deny: IDENTIFYING_KEYS },
    response: { deny: IDENTIFYING_KEYS },
  },
  httpBodies: [],
  urlQueryParams: { deny: IDENTIFYING_KEYS },
  genAI: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  graphQL: { document: false, variables: false },
};

module.exports = { SENTRY_DATA_COLLECTION };
