import { memo } from 'react';
import useLegacyScript from '../../legacy/useLegacyScript';
import init from './legacy';
import AccountMenu from '../../components/AccountMenu';
import './styles.css';

function UploadPdfPage() {
  const ref = useLegacyScript(init);
  return (
    <div className="pg pg-upload-pdf" ref={ref}>
      <main className="main">
        <header className="topbar">
          <input className="search" placeholder="Search files, subjects, topics..." aria-label="Search files" />
          <div className="top-spacer"></div>
          <button className="top-btn" aria-label="Notifications">
            ♧
          </button>
          <AccountMenu />
        </header>
        <section className="content">
          <div className="heading">
            <div>
              <h1>
                Create File
              </h1>
              <p>
                Create and configure Splenexa study material. Add details and publish to students.
              </p>
            </div>
            <div className="actions">
              <select className="control">
                <option>
                  Last 30 Days
                </option>
                <option>
                  Last 7 Days
                </option>
                <option>
                  Last 90 Days
                </option>
                <option>
                  Custom Range
                </option>
              </select>
              <a className="btn" href="/fmge-pdf-management" data-fmge-back="File Management">
                <i className="bi bi-arrow-left" aria-hidden="true"></i>
                Back to File Management
              </a>
            </div>
          </div>
          <div id="formError" className="error" role="alert"></div>
          <form id="pdfForm" noValidate>
            <div className="grid two">
              <div>
                <div className="card">
                  <div className="section-title">
                    <h2>
                      File Details
                    </h2>
                    <span>
                      Required fields *
                    </span>
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="materialTitle">
                      Material Title *
                    </label>
                    <input className="control" id="materialTitle" required style={{ width: "100%" }} placeholder="Enter the File Name.." />
                  </div>
                  <div className="form-grid">
                    <div className="field">
                      <label className="label" htmlFor="subject">
                        Subject *
                      </label>
                      <select className="control" id="subject" required style={{ width: "calc(100% - 6px)", marginLeft: 6 }}>
                        <option value="">
                          Select subject
                        </option>
                        <option>
                          Anatomy
                        </option>
                        <option>
                          Physiology
                        </option>
                        <option>
                          Biochemistry
                        </option>
                        <option>
                          Microbiology
                        </option>
                        <option>
                          Pathology
                        </option>
                        <option>
                          Pharmacology
                        </option>
                        <option>
                          Forensic Medicine
                        </option>
                        <option>
                          PSM
                        </option>
                        <option>
                          Ophthalmology
                        </option>
                        <option>
                          ENT
                        </option>
                        <option>
                          Medicine
                        </option>
                        <option>
                          Surgery
                        </option>
                        <option>
                          Obs and Gynge
                        </option>
                        <option>
                          Pediatrics
                        </option>
                        <option>
                          Anaesthesia
                        </option>
                        <option>
                          Dermatology
                        </option>
                        <option>
                          Psychiatry
                        </option>
                        <option>
                          Orthopaedics
                        </option>
                        <option>
                          Radiology
                        </option>
                      </select>
                    </div>
                    <div className="field">
                      <label className="label" htmlFor="areaType">
                        Area Type *
                      </label>
                      <select className="control" id="areaType" required style={{ width: "100%" }}>
                        <option value="">Select area type</option>
                        <option value="image_bank">Image Bank</option>
                        <option value="pdf">PDF</option>
                      </select>
                    </div>
                  </div>
                  <div className="form-grid details-publishing-grid">
                    <div>
                      <div className="field">
                        <label className="label" htmlFor="instructor">
                          Instructor
                        </label>
                        <input className="control" id="instructor" type="text" placeholder="Enter instructor name" style={{ width: "100%" }} />
                      </div>
                      <div className="field">
                        <label className="label" htmlFor="accessType">
                          Access Type *
                        </label>
                        <select className="control" id="accessType" required style={{ width: "calc(100% - 6px)", marginLeft: 6 }} defaultValue="Paid">
                          <option value="Paid">Paid</option>
                          <option value="Free">Free</option>
                        </select>
                      </div>
                    </div>
                    <div className="publishing-options-inline">
                      <div className="section-title">
                        <h2>Publishing Options</h2>
                      </div>
                      <div className="field">
                        <label className="label" htmlFor="publishingStatus">
                          Publishing Status *
                        </label>
                        <select className="control" id="publishingStatus" required style={{ width: "100%" }}>
                            <option value="Draft">Draft</option>
                            <option value="Published">Publish Now</option>
                            <option value="Scheduled">Schedule Publish</option>
                        </select>
                      </div>
                      <div className="field" id="scheduleField" hidden>
                        <label className="label" htmlFor="scheduleDate">
                          Schedule Date and Time
                        </label>
                        <input className="control" id="scheduleDate" type="datetime-local" style={{ width: "100%" }} />
                      </div>
                      <div className="actions">
                        <button type="button" className="btn" id="draftButton">
                          Save as Draft
                        </button>
                        <button type="submit" className="btn primary" id="publishButton">
                          Publish File
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="field">
                    <label className="label">
                      Description *
                    </label>
                    <div className="editor-toolbar">
                      <button type="button" data-command="bold">
                        <b>
                          B
                        </b>
                      </button>
                      <button type="button" data-command="italic">
                        <i>
                          I
                        </i>
                      </button>
                      <button type="button" data-command="underline">
                        <u>
                          U
                        </u>
                      </button>
                      <button type="button" data-command="insertUnorderedList">
                        • List
                      </button>
                      <button type="button" data-command="createLink">
                        Link
                      </button>
                    </div>
                    <div id="description" className="editor" contentEditable="true" role="textbox" aria-label="File description"></div>
                  </div>
                </div>
                <div className="card">
                  <div className="section-title">
                    <h2>
                      File Upload
                    </h2>
                    <span>Resumable upload · up to 1 GB</span>
                  </div>
                  <div className="dropzone" id="pdfDropzone">
                    <div>
                      <strong>
                        <i className="bi bi-cloud-arrow-up" aria-hidden="true"></i>
                        Drag and drop your file here
                      </strong>
                      <span>
                        <span id="fileTypeLabel">Select a PDF file</span> · maximum size 1 GB
                      </span>
                      <input id="studyFileInput" type="file" accept=".pdf,application/pdf" />
                    </div>
                  </div>
                  <p id="fileMeta" className="notice">
                    No file selected
                  </p>
                  <div className="upload-progress" id="uploadProgress" hidden>
                    <progress id="uploadProgressBar" value="0" max="100"></progress>
                    <span id="uploadProgressLabel">Preparing upload…</span>
                  </div>
                </div>
              </div>
              <div>
                <div className="card">
                  <div className="section-title">
                    <h2>
                      File Preview
                    </h2>
                    <span>In-app reader after upload</span>
                  </div>
                  <div className="reader" id="previewArea">
                    <div className="reader-page" id="previewPlaceholder">
                      <strong>
                        File Preview
                      </strong>
                      <span>
                        Select a PDF or image to preview it here.
                      </span>
                    </div>
                    <canvas id="previewCanvas" hidden aria-label="PDF page preview"></canvas>
                    <img id="previewImage" hidden alt="Selected image preview" />
                    <div id="previewError" className="reader-error" role="alert" hidden></div>
                  </div>
                  <div className="reader-controls">
                    <button type="button" className="btn" id="prevPage" disabled>
                      <i className="bi bi-arrow-left" aria-hidden="true"></i> Previous
                    </button>
                    <span id="pageIndicator">0 / 0</span>
                    <button type="button" className="btn" id="zoomOut" disabled aria-label="Zoom out">
                      −
                    </button>
                    <span id="zoomLabel">100%</span>
                    <button type="button" className="btn" id="zoomIn" disabled aria-label="Zoom in">
                      +
                    </button>
                    <button type="button" className="btn" id="nextPage" disabled>
                      Next <i className="bi bi-arrow-right" aria-hidden="true"></i>
                    </button>
                  </div>
                  <p className="helper">
                    Uploaded files are available to students in the mobile app.
                  </p>
                </div>
                <div className="card">
                  <div className="section-title">
                    <h2>
                      File Settings
                    </h2>
                  </div>
                  <label className="check-row">
                    <input id="allowDownload" type="checkbox" />
                    {" "}
                    Allow Download
                  </label>
                  <label className="check-row">
                    <input id="showCurriculum" type="checkbox" defaultChecked />
                    {" "}
                    Show in Curriculum
                  </label>
                  <label className="check-row">
                    <input id="featuredMaterial" type="checkbox" />
                    {" "}
                    Featured Material
                  </label>
                  <label className="check-row">
                    <input id="enableComments" type="checkbox" />
                    {" "}
                    Enable Comments
                  </label>
                </div>
                <div className="card published-summary" id="publishedSummary">
                  <div className="section-title">
                    <h2>
                      Publication Summary
                    </h2>
                    <span className="badge">
                      Ready
                    </span>
                  </div>
                  <div className="status-line">
                    <span>
                      Material
                    </span>
                    <b id="summaryTitle"></b>
                  </div>
                  <div className="status-line">
                    <span>
                      Status
                    </span>
                    <b>
                      Published
                    </b>
                  </div>
                  <div className="actions" style={{ marginTop: "12px" }}>
                    <button type="button" className="btn">
                      View File
                    </button>
                    <a className="btn" href="/fmge-pdf-management" data-fmge-back="File Management">
                      Return to File Management
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}

export default memo(UploadPdfPage);
