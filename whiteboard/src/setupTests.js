// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

if (!global.Path2D) {
  global.Path2D = class Path2D {};
}

HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
  clearRect: jest.fn(),
  fill: jest.fn(),
  fillText: jest.fn(),
  isPointInPath: jest.fn(() => false),
  measureText: jest.fn(() => ({ width: 0 })),
  restore: jest.fn(),
  save: jest.fn(),
}));
