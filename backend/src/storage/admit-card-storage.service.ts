import minioClient, { bucketName } from "./minio.client";

export async function uploadAdmitCardPdf(
  candidateId: string,
  pdfBuffer: Buffer
): Promise<string> {
  const objectName = `admit-cards/${candidateId}.pdf`;

  await minioClient.putObject(
    bucketName,
    objectName,
    pdfBuffer,
    pdfBuffer.length,
    {
      "Content-Type": "application/pdf"
    }
  );

  return objectName;
}
