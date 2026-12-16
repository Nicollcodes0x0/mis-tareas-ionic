/** Reintenta una vez cada prueba que falla y muestra el error del primer intento. */
jest.retryTimes(1, { logErrorsBeforeRetry: true });
