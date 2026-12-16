const path = require('path');
const puppeteer = require('puppeteer');

async function main() {
  const htmlPath = path.resolve(__dirname, 'flowcharts.html');
  const pdfPath = path.resolve(__dirname, 'LECTURE_TO_NOTE_Flowcharts.pdf');
  const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/');

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.goto(fileUrl, { waitUntil: 'networkidle0', timeout: 120000 });
    await page.waitForFunction(() => document.body.classList.contains('ready'), {
      timeout: 60000,
    });
    // Extra settle time for SVG layout
    await new Promise((r) => setTimeout(r, 1000));

    await page.pdf({
      path: pdfPath,
      format: 'A4',
      printBackground: true,
      margin: { top: '14mm', right: '12mm', bottom: '14mm', left: '12mm' },
    });

    console.log('PDF_CREATED', pdfPath);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
