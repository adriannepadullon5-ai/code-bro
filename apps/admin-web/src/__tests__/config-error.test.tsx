import { describe, expect, it } from '@jest/globals';
import ConfigErrorScreen from '@/components/config-error-screen';

describe('config error screen', () => {
  it('renders when env is missing', () => {
    const json = JSON.stringify(<ConfigErrorScreen />);
    expect(json).toContain('Configuration error');
  });
});
