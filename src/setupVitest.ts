import "@testing-library/jest-dom";

expect.extend({
  toBeNullish(received) {
    const { isNot } = this;
    return {
      // do not alter your "pass" based on isNot. Vitest does it for you
      pass: received == null,
      message: () => `expected ${received}${isNot ? " not" : ""} to be nullish`,
    };
  },
});
