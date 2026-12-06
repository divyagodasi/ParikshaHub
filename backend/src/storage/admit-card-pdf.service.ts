import PDFDocument from "pdfkit";

interface AdmitCardPdfData {
  cardNumber: string;
  candidateId: string;
  fullName: string;
  district: string;
  centreName: string;
  centreDistrict: string;
  shift: number;
}

export function generateAdmitCardPdf(
  data: AdmitCardPdfData
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const document = new PDFDocument({
      size: "A4",
      margin: 50
    });

    const chunks: Buffer[] = [];

    document.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });

    document.on("end", () => {
      resolve(Buffer.concat(chunks));
    });

    document.on("error", reject);

    document.fontSize(22)
      .text("PARIKSHAHUB", { align: "center" });

    document.moveDown();
    document.fontSize(18)
      .text("EXAMINATION ADMIT CARD", { align: "center" });

    document.moveDown(2);
    document.fontSize(12);

    document.text(`Admit Card Number: ${data.cardNumber}`);
    document.moveDown();

    document.text(`Candidate Name: ${data.fullName}`);
    document.text(`Candidate ID: ${data.candidateId}`);
    document.text(`District: ${data.district}`);

    document.moveDown();
    document.text("EXAM CENTRE DETAILS", { underline: true });
    document.moveDown(0.5);

    document.text(`Centre: ${data.centreName}`);
    document.text(`Centre District: ${data.centreDistrict}`);
    document.text(`Shift: ${data.shift}`);

    document.moveDown(3);
    document.fontSize(10)
      .text(
        "Please carry this admit card to the examination centre.",
        { align: "center" }
      );

    document.end();
  });
}
