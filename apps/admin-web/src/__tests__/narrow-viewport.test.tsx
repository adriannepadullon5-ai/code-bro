import { describe, expect, it } from '@jest/globals';
import AdminNotice from '@admin/app/admin/narrow-viewport';

describe('narrow viewport notice', () => {
  it('renders the use-a-computer notice', () => {
    const json = JSON.stringify(<AdminNotice />);
    expect(json).toContain('use a computer');
  });
});
