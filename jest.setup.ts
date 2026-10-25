// Shared test setup: no real storage or network in unit tests.
jest.mock("@react-native-async-storage/async-storage", () =>
  // jest.mock factories are hoisted above imports, so they must use require().
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

// Screens and components call the API through this instance; tests set the
// responses per case with e.g. `mockedApi.get.mockResolvedValueOnce(...)`.
jest.mock("@/axiosInstance", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));
