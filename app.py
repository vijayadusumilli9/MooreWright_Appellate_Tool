import os
import time
from flask import Flask, render_template, request, jsonify, send_from_directory
from werkzeug.utils import secure_filename

# --- NEW LIBRARIES ---
from pypdf import PdfReader, PdfWriter, PageObject
from pdf2docx import Converter

# Configuration
UPLOAD_FOLDER = 'uploads'
DOWNLOAD_FOLDER = 'downloads'
ALLOWED_EXTENSIONS = {'pdf'}

# Ensure directories exist
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(DOWNLOAD_FOLDER, exist_ok=True)

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['DOWNLOAD_FOLDER'] = DOWNLOAD_FOLDER

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# ==========================================
#  CORE LOGIC FUNCTIONS (The "Real Work")
# ==========================================

def create_booklet_pdf(input_path, output_path):
    """
    Rearranges pages into 'Printer Spreads' for booklet printing.
    1. Adds blank pages until total % 4 == 0.
    2. Reorders pages: [Last, 1, 2, Last-1, Last-2, 3...]
    """
    reader = PdfReader(input_path)
    writer = PdfWriter()
    
    # 1. Get all pages
    pages = list(reader.pages)
    total_pages = len(pages)
    
    # 2. Add blank pages if needed (Booklets must be multiples of 4)
    if total_pages % 4 != 0:
        pages_needed = 4 - (total_pages % 4)
        # Create a blank page with the same size as the first page
        if total_pages > 0:
            width = pages[0].mediabox.width
            height = pages[0].mediabox.height
            for _ in range(pages_needed):
                pages.append(PageObject.create_blank_page(width=width, height=height))
    
    # Update total count
    total_pages = len(pages)
    
    # 3. Imposition Logic (Simple Booklet Order)
    # We take from the start and end of the list moving inward
    output_order = []
    left_idx = 0
    right_idx = total_pages - 1
    
    while left_idx < right_idx:
        # Sheet Front: Last Page (Left) + First Page (Right)
        output_order.append(pages[right_idx]) 
        output_order.append(pages[left_idx])  
        
        # Sheet Back: Second Page (Left) + Second to Last (Right)
        output_order.append(pages[left_idx + 1]) 
        output_order.append(pages[right_idx - 1]) 
        
        left_idx += 2
        right_idx -= 2

    # Add the reordered pages to writer
    for page in output_order:
        writer.add_page(page)

    # Save
    with open(output_path, "wb") as f:
        writer.write(f)

def create_word_doc(input_path, output_path):
    """Converts PDF to DOCX using pdf2docx library."""
    try:
        cv = Converter(input_path)
        cv.convert(output_path, start=0, end=None)
        cv.close()
    except Exception as e:
        print(f"Error converting to Word: {e}")
        # Create a dummy file if conversion fails just so app doesn't crash
        with open(output_path, 'w') as f:
            f.write(f"Conversion failed. Error: {str(e)}")


# ==========================================
#  FLASK ROUTES
# ==========================================

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/convert', methods=['POST'])
def convert_file():
    if 'file' not in request.files:
        return jsonify({'status': 'error', 'message': 'No file part'})
    
    file = request.files['file']
    output_name = request.form.get('outputName', 'output')
    output_format = request.form.get('outputFormat', 'pdf')
    
    if file.filename == '':
        return jsonify({'status': 'error', 'message': 'No selected file'})
    
    if file and allowed_file(file.filename):
        filename = secure_filename(file.filename)
        input_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        
        # Save the uploaded file temporarily so we can process it
        file.save(input_path)
        
        # Determine paths
        if output_format == 'docx':
            file_ext = '.docx'
            output_filename = secure_filename(output_name + file_ext)
            output_path = os.path.join(app.config['DOWNLOAD_FOLDER'], output_filename)
            
            # --- RUN WORD LOGIC ---
            create_word_doc(input_path, output_path)
            
        else:
            file_ext = '.pdf'
            output_filename = secure_filename(output_name + file_ext)
            output_path = os.path.join(app.config['DOWNLOAD_FOLDER'], output_filename)
            
            # --- RUN BOOKLET LOGIC ---
            create_booklet_pdf(input_path, output_path)

        # Cleanup (Optional: remove input file to save space)
        # os.remove(input_path) 

        return jsonify({'status': 'success', 'download_filename': output_filename})
    
    return jsonify({'status': 'error', 'message': 'Invalid file type'})

@app.route('/download/<filename>')
def download_file(filename):
    return send_from_directory(app.config['DOWNLOAD_FOLDER'], filename, as_attachment=True)

if __name__ == '__main__':
    app.run(debug=True)