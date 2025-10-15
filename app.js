const express = require('express');
const multer = require('multer');
const puppeteer = require('puppeteer');
const path = require('path');
const app = express();
const port = 3000;

// Set up EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Configure Multer for form data and file uploads
const upload = multer({
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit for photo
    fileFilter: (req, file, cb) => {
        if (file && file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(null, false); // Skip non-image files
        }
    }
});

// Temporary in-memory storage for form data (no database)
let cvData = {};

// Root route: Render form page
app.get('/', (req, res) => {
    res.render('index');
});

// Generate CV preview from form input
app.post('/generate', upload.single('photo'), (req, res) => {
    let photoBase64 = '';
    if (req.file) {
        photoBase64 = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    }

    cvData = {
        name: req.body.name || '',
        email: req.body.email || '',
        phone: req.body.phone || '',
        summary: req.body.summary || '',
        experience: req.body.experience || '',
        education: req.body.education || '',
        skills: req.body.skills ? req.body.skills.split(',').map(skill => skill.trim()) : [],
        languages: req.body.languages ? req.body.languages.split(',').map(lang => lang.trim()) : [],
        socialMedia: {
            linkedin: req.body.linkedin || '',
            github: req.body.github || '',
            twitter: req.body.twitter || ''
        },
        photo: photoBase64 || ''
    };

    res.render('cv', { cv: cvData });
});

// Download PDF
app.get('/download', async (req, res) => {
    try {
        const browser = await puppeteer.launch({ headless: true });
        const page = await browser.newPage();
        // Match webpage's exact dimensions
        await page.setViewport({ width: 900, height: 1200, deviceScaleFactor: 1 });
        await page.setJavaScriptEnabled(true);
        const html = await new Promise((resolve, reject) => {
            app.render('cv', { cv: cvData }, (err, html) => {
                if (err) reject(err);
                else resolve(html);
            });
        });
        await page.setContent(html, { waitUntil: 'networkidle0' }); // Wait for all resources
        const pdfBuffer = await page.pdf({
            width: '900px', // Match cv-container
            height: '1200px', // Approximate content height
            printBackground: true,
            margin: { top: '40px', right: '40px', bottom: '40px', left: '40px' }, // Match webpage
            scale: 1, // No scaling
            preferCSSPageSize: false // Use explicit dimensions
        });
        await browser.close();
        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': 'attachment; filename="cv.pdf"',
            'Content-Length': pdfBuffer.length
        });
        res.send(pdfBuffer);
    } catch (error) {
        console.error(error);
        res.status(500).send('Error generating PDF');
    }
});

app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});