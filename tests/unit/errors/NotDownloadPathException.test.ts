import { NotDownloadPathException } from '../../../app/src/errors/NotDownloadPathException';

describe('NotDownloadPathException', () => {
  it('should be an instance of Error', () => {
    const exception = new NotDownloadPathException('Test message');
    expect(exception).toBeInstanceOf(Error);
  });

  it('should have correct name property', () => {
    const exception = new NotDownloadPathException('Test message');
    expect(exception.name).toBe('NotDownloadPathException');
  });

  it('should preserve the message', () => {
    const message = 'ATTACHMENT_SAVE_DIR is required for local storage';
    const exception = new NotDownloadPathException(message);
    expect(exception.message).toBe(message);
  });

  it('should have a stack trace', () => {
    const exception = new NotDownloadPathException('Test');
    expect(exception.stack).toBeDefined();
  });
});