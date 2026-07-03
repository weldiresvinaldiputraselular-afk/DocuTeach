const fs = require('fs');
const path = require('path');
const pdf = require('pdf-parse');
const mammoth = require('mammoth');
const textract = require('textract');

const extractTextFromFile = async (filePath) => {
    const extension = path.extname(filePath).toLowerCase();
    
    try {
        // Handle different file types
        if (extension === '.pdf') {
            const dataBuffer = fs.readFileSync(filePath);
            const data = await pdf(dataBuffer);
            return data.text || '';
        } else if (extension === '.docx') {
            const result = await mammoth.extractRawText({ path: filePath });
            return result.value || '';
        } else if (extension === '.doc' || extension === '.ppt' || extension === '.pptx') {
            return new Promise((resolve, reject) => {
                textract.fromFileWithPath(filePath, (error, text) => {
                    if (error) {
                        reject(error);
                    } else {
                        resolve(text || '');
                    }
                });
            });
        } else if (extension === '.txt' || extension === '.csv') {
            return fs.readFileSync(filePath, 'utf8');
        } else {
            // For other files, try to extract as text
            try {
                return fs.readFileSync(filePath, 'utf8');
            } catch (e) {
                console.warn('Could not extract text from file:', filePath);
                return '';
            }
        }
    } catch (error) {
        console.error('Text extraction error:', error);
        throw new Error(`Failed to extract text from file: ${error.message}`);
    }
};

const processDocumentText = (text) => {
    if (!text) return '';
    
    // Clean and normalize text
    return text
        .replace(/\s+/g, ' ')      // Replace multiple spaces with single space
        .replace(/\n/g, ' ')       // Replace newlines with spaces
        .replace(/[^\w\s.,;:!?()\-']/g, ' ') // Remove special characters
        .trim()
        .substring(0, 10000);      // Limit text length
};

const getFileType = (filePath) => {
    const extension = path.extname(filePath).toLowerCase();
    const typeMap = {
        '.pdf': 'PDF',
        '.docx': 'DOCX',
        '.doc': 'DOC',
        '.pptx': 'PPTX',
        '.ppt': 'PPT',
        '.txt': 'TXT',
        '.csv': 'CSV',
        '.zip': 'ZIP',
        '.rar': 'RAR'
    };
    return typeMap[extension] || 'Unknown';
};

module.exports = {
    extractTextFromFile,
    processDocumentText,
    getFileType
};