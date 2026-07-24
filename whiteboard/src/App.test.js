import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the whiteboard shell', () => {
  render(<App />);
  expect(screen.getByText(/login to create and save boards/i)).toBeInTheDocument();
});
