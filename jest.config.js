module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/shared', '<rootDir>/api', '<rootDir>/ui'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.jest.json' }] },
  passWithNoTests: false,
};
