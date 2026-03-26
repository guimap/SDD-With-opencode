import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { LocalStorageStrategy } from '../LocalStorageStrategy';
import { NotDownloadPathException, AttachmentSaveException } from '../../errors';

describe('LocalStorageStrategy', () => {
  let tempDir: string;
  let originalEnv: string | undefined;

  beforeEach(async () => {
    // Criar diretório temporário para testes
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'attachment-storage-test-'));
    originalEnv = process.env.ATTACHMENT_SAVE_DIR;
    process.env.ATTACHMENT_SAVE_DIR = tempDir;
  });

  afterEach(async () => {
    // Limpar diretório temporário
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignorar erros de limpeza
    }
    
    // Restaurar env original
    if (originalEnv !== undefined) {
      process.env.ATTACHMENT_SAVE_DIR = originalEnv;
    } else {
      delete process.env.ATTACHMENT_SAVE_DIR;
    }
  });

  describe('validateConfiguration', () => {
    it('should return true when ATTACHMENT_SAVE_DIR is defined', () => {
      const strategy = new LocalStorageStrategy();
      expect(strategy.validateConfiguration()).toBe(true);
    });

    it('should throw NotDownloadPathException when ATTACHMENT_SAVE_DIR is undefined', () => {
      delete process.env.ATTACHMENT_SAVE_DIR;
      
      const strategy = new LocalStorageStrategy();
      
      expect(() => {
        strategy.validateConfiguration();
      }).toThrow(NotDownloadPathException);
      
      expect(() => {
        strategy.validateConfiguration();
      }).toThrow('ATTACHMENT_SAVE_DIR environment variable is required for Local storage strategy');
    });

    it('should throw NotDownloadPathException when ATTACHMENT_SAVE_DIR is empty', () => {
      process.env.ATTACHMENT_SAVE_DIR = '';
      
      const strategy = new LocalStorageStrategy();
      
      expect(() => {
        strategy.validateConfiguration();
      }).toThrow(NotDownloadPathException);
    });
  });

  describe('save', () => {
    let strategy: LocalStorageStrategy;

    beforeEach(() => {
      strategy = new LocalStorageStrategy();
    });

    it('should save PDF with original filename successfully', async () => {
      const filename = 'document.pdf';
      const content = Buffer.from('PDF content').toString('base64');
      
      const savedPath = await strategy.save(filename, content);
      
      expect(savedPath).toBe(path.join(tempDir, 'document.pdf'));
      
      // Verificar que o arquivo foi salvo corretamente
      const savedContent = await fs.readFile(savedPath);
      expect(savedContent.toString()).toBe('PDF content');
    });

    it('should allow overwrite of existing file', async () => {
      const filename = 'document.pdf';
      const content1 = Buffer.from('First content').toString('base64');
      const content2 = Buffer.from('Second content').toString('base64');
      
      // Salvar primeira vez
      const savedPath1 = await strategy.save(filename, content1);
      let fileContent = await fs.readFile(savedPath1, 'utf8');
      expect(fileContent).toBe('First content');
      
      // Sobrescrever
      const savedPath2 = await strategy.save(filename, content2);
      expect(savedPath2).toBe(savedPath1); // Mesmo caminho
      
      fileContent = await fs.readFile(savedPath2, 'utf8');
      expect(fileContent).toBe('Second content');
    });

    describe('filename sanitization', () => {
      it('should sanitize path traversal characters', async () => {
        const filename = '../../../malicious.pdf';
        const content = Buffer.from('content').toString('base64');
        
        const savedPath = await strategy.save(filename, content);
        
        // O resultado esperado é '______malicious.pdf' baseado na implementação atual
        expect(savedPath).toBe(path.join(tempDir, '______malicious.pdf'));
        expect(await fs.readFile(savedPath, 'utf8')).toBe('content');
      });

      it('should sanitize Windows problematic characters', async () => {
        const filename = 'doc<>:|"?*.pdf';
        const content = Buffer.from('content').toString('base64');
        
        const savedPath = await strategy.save(filename, content);
        
        expect(savedPath).toBe(path.join(tempDir, 'doc_______.pdf'));
        expect(await fs.readFile(savedPath, 'utf8')).toBe('content');
      });

      it('should handle empty or dot-only filenames', async () => {
        const testCases = ['', '.', '..', '   '];
        const content = Buffer.from('content').toString('base64');
        
        for (const filename of testCases) {
          const savedPath = await strategy.save(filename, content);
          const savedFilename = path.basename(savedPath);
          
          expect(savedFilename).toMatch(/^attachment_\d+$/);
          expect(await fs.readFile(savedPath, 'utf8')).toBe('content');
        }
      });

      it('should truncate very long filenames', async () => {
        const longName = 'a'.repeat(300);
        const filename = longName + '.pdf';
        const content = Buffer.from('content').toString('base64');
        
        const savedPath = await strategy.save(filename, content);
        const savedFilename = path.basename(savedPath);
        
        expect(savedFilename.length).toBeLessThanOrEqual(255);
        expect(savedFilename.endsWith('.pdf')).toBe(true);
        expect(await fs.readFile(savedPath, 'utf8')).toBe('content');
      });
    });

    describe('error handling', () => {
      it('should throw AttachmentSaveException when directory creation fails', async () => {
        // Usar um path que não pode ser criado (ex: subdiretório de um arquivo)
        const invalidDir = path.join(tempDir, 'file.txt', 'subdir');
        
        // Criar um arquivo onde deveria ser um diretório
        await fs.writeFile(path.join(tempDir, 'file.txt'), 'content');
        
        process.env.ATTACHMENT_SAVE_DIR = invalidDir;
        const strategy = new LocalStorageStrategy();
        
        const filename = 'test.pdf';
        const content = Buffer.from('content').toString('base64');
        
        await expect(strategy.save(filename, content))
          .rejects.toThrow(AttachmentSaveException);
        
        await expect(strategy.save(filename, content))
          .rejects.toThrow('Failed to create save directory');
      });

      it('should throw AttachmentSaveException when write permission denied', async () => {
        const filename = 'test.pdf';
        const content = Buffer.from('content').toString('base64');
        
        // Simular falta de permissão criando diretório readonly
        await fs.chmod(tempDir, 0o444);
        
        await expect(strategy.save(filename, content))
          .rejects.toThrow(AttachmentSaveException);
        
        await expect(strategy.save(filename, content))
          .rejects.toThrow('Failed to save attachment "test.pdf"');
        
        // Restaurar permissão para cleanup
        await fs.chmod(tempDir, 0o755);
      });
    });

    describe('directory creation', () => {
      it('should create save directory if it does not exist', async () => {
        const newDir = path.join(tempDir, 'new', 'nested', 'dir');
        process.env.ATTACHMENT_SAVE_DIR = newDir;
        
        const strategy = new LocalStorageStrategy();
        const filename = 'test.pdf';
        const content = Buffer.from('content').toString('base64');
        
        // Verificar que o diretório não existe
        await expect(fs.access(newDir)).rejects.toThrow();
        
        const savedPath = await strategy.save(filename, content);
        
        // Verificar que o diretório foi criado e o arquivo salvo
        expect(savedPath).toBe(path.join(newDir, 'test.pdf'));
        expect(await fs.readFile(savedPath, 'utf8')).toBe('content');
      });
    });
  });
});