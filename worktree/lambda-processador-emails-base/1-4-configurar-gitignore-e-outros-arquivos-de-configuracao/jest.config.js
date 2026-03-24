module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts', '**/*.spec.ts'],
  transform: {
    '^.+\\.tsx?$': 'ts-jest',
  },
  moduleNameMapper: {
    '^@app/(.*)$': '<rootDir>/app/src/$1',
    '^@handlers/(.*)$': '<rootDir>/app/src/handlers/$1',
    '^@services/(.*)$': '<rootDir>/app/src/services/$1',
    '^@repositories/(.*)$': '<rootDir>/app/src/repositories/$1',
    '^@models/(.*)$': '<rootDir>/app/src/models/$1',
    '^@interfaces/(.*)$': '<rootDir>/app/src/interfaces/$1',
    '^@pipelines/(.*)$': '<rootDir>/app/src/pipelines/$1',
  },
  collectCoverageFrom: [
    'app/src/**/*.ts',
    '!app/src/**/*.d.ts',
    '!app/src/**/*.test.ts',
    '!app/src/**/*.spec.ts',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
};