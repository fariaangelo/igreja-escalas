// Interface de storage: o domínio só conhece isto. Implementação S3/MinIO entra na Etapa 3.
export interface Storage {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  getSignedUrl(key: string, expiresInSec: number): Promise<string>;
  delete(key: string): Promise<void>;
}
