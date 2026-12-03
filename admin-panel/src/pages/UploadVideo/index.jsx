import { memo } from 'react';
import useLegacyScript from '../../legacy/useLegacyScript';
import init from './legacy';
import AccountMenu from '../../components/AccountMenu';
import './styles.css';

function UploadVideoPage() {
  const ref = useLegacyScript(init);
  return (
    <div className="pg pg-upload-video" ref={ref}>
      <main>
        <div className="top">
          <label className="search">
            <i className="bi bi-search"></i>
            <input placeholder="Search videos, subjects, topics, instructors..." />
          </label>
          <div className="r">
            <div className="bell">
              <i className="bi bi-bell"></i>
              <em>
                8
              </em>
            </div>
            <AccountMenu />
          </div>
        </div>
        <div className="wrap">
          <div className="hd">
            <div>
              <h1>
                <span id="video-page-title">Upload Video</span>
                {" "}
                <i className="bi bi-cloud-arrow-up-fill"></i>
              </h1>
              <p id="video-page-subtitle">
                Upload and configure FMGE video content. Add details, set access and publish to students.
              </p>
            </div>
            <div className="hr">
              <button className="back" id="back-to-videos" type="button">
                <i className="bi bi-arrow-left"></i>
                Back to Videos
              </button>
              <div className="date">
                <i className="bi bi-calendar-event"></i>
                01 Apr 2024 - 30 Apr 2024
                {" "}
                <i className="bi bi-chevron-down" style={{ marginLeft: "6px" }}></i>
              </div>
            </div>
          </div>
          <div className="cols">
            <div className="stack">
              <div className="card" style={{ paddingBottom: "12px" }}>
                <h3>
                  <i className="bi bi-file-earmark-text-fill"></i>
                  Video Details
                </h3>
                <label className="f">
                  Video Title
                  {" "}
                  <s>
                    *
                  </s>
                </label>
                <input
                  className="in"
                  id="video-title"
                  name="videoTitle"
                  maxLength="180"
                  required
                  placeholder="Enter video title (e.g. Cardiovascular System - Part 1)"
                />
                <div className="g2">
                  <div>
                    <label className="f">
                      Subject
                      {" "}
                      <s>
                        *
                      </s>
                    </label>
                    <div className="sl form-dropdown">
                      <select id="video-subject" aria-label="Subject" defaultValue="" required>
                        <option value="">
                          Select subject
                        </option>
                        <option value="Anatomy">Anatomy</option>
                        <option value="Physiology">Physiology</option>
                        <option value="Biochemistry">Biochemistry</option>
                        <option value="Microbiology">Microbiology</option>
                        <option value="Pathology">Pathology</option>
                        <option value="Pharmacology">Pharmacology</option>
                        <option value="Forensic Medicine">Forensic Medicine</option>
                        <option value="PSM">PSM</option>
                        <option value="Ophthalmology">Ophthalmology</option>
                        <option value="ENT">ENT</option>
                        <option value="Medicine">Medicine</option>
                        <option value="Surgery">Surgery</option>
                        <option value="Obs and Gynge">Obs and Gynge</option>
                        <option value="Pediatrics">Pediatrics</option>
                        <option value="Anaesthesia">Anaesthesia</option>
                        <option value="Dermatology">Dermatology</option>
                        <option value="Psychiatry">Psychiatry</option>
                        <option value="Orthopaedics">Orthopaedics</option>
                        <option value="Radiology">Radiology</option>
                      </select>
                      <i className="bi bi-chevron-down"></i>
                    </div>
                  </div>
                  <div>
                    <label className="f">
                      Instructor
                    </label>
                    <input
                      className="in"
                      type="text"
                      id="video-instructor"
                      name="instructor"
                      placeholder="Enter instructor name"
                    />
                  </div>
                  <div className="access-type-field">
                    <label className="f" htmlFor="video-access-type">
                      Access Type
                      {" "}
                      <s>*</s>
                    </label>
                    <div className="sl form-dropdown">
                      <select id="video-access-type" aria-label="Access Type" defaultValue="Paid" required>
                        <option value="Paid">Paid</option>
                        <option value="Free">Free</option>
                      </select>
                      <i className="bi bi-chevron-down"></i>
                    </div>
                  </div>
                  <div className="video-edit-duration" hidden id="video-edit-duration-wrap">
                    <label className="f" htmlFor="video-edit-duration">
                      Duration (seconds)
                    </label>
                    <input
                      className="in"
                      id="video-edit-duration"
                      max="7200"
                      min="1"
                      required
                      type="number"
                    />
                  </div>
                </div>
                <label className="f">
                  Description
                  {" "}
                  <s>
                    *
                  </s>
                </label>
                <div className="ed">
                  <div className="tb">
                    <span>
                      Normal
                      {" "}
                      <i className="bi bi-chevron-expand" style={{ fontSize: "10px" }}></i>
                    </span>
                    <b>
                      B
                    </b>
                    <i style={{ fontFamily: "serif", fontWeight: "600" }}>
                      I
                    </i>
                    <u style={{ fontWeight: "600" }}>
                      U
                    </u>
                    <span className="sep"></span>
                    <i className="bi bi-list-ul"></i>
                    <i className="bi bi-list-ol"></i>
                    <span className="sep"></span>
                    <i className="bi bi-link-45deg"></i>
                  </div>
                  <div
                    className="b"
                    id="video-description"
                    contentEditable="true"
                    data-ph="Enter video description, key points, learning objectives..."
                  ></div>
                </div>
              </div>
              <div className="card" id="video-upload-card">
                <h3 style={{ marginBottom: "0" }}>
                  <i className="bi bi-cloud-arrow-up-fill"></i>
                  Video File Upload
                </h3>
                <div className="dz" id="video-dropzone" tabIndex="0" role="button" aria-controls="video-file">
                  <input id="video-file" type="file" accept="video/mp4,video/quicktime,video/x-msvideo,video/x-matroska" />
                  <i className="bi bi-cloud-arrow-up"></i>
                  <span>
                    Drag and drop your video file here
                    <br />
                    or click to browse
                  </span>
                  <strong className="file-name" id="video-file-name"></strong>
                </div>
                <div className="sup">
                  Supported formats: MP4, MOV, AVI, MKV
                  {" "}
                  <b>
                    |
                  </b>
                  {" "}
                  Max file size: 10 GB
                  {" "}
                  <b>
                    |
                  </b>
                  {" "}
                  Max duration: 2 hours
                  {" "}
                  <b>
                    |
                  </b>
                  {" "}
                  1080p recommended
                </div>
              </div>
              <div className="card" id="video-upload-progress">
                <h3 style={{ marginBottom: "6px" }}>
                  <i className="bi bi-arrow-repeat"></i>
                  Upload Progress
                </h3>
                <div className="up">
                  <div className="th">
                    <i className="bi bi-camera-video-fill"></i>
                  </div>
                  <div className="m">
                    <b id="video-upload-name">Select a video to upload</b>
                    <div>
                      <span id="video-upload-progress-label">Ready to upload video and thumbnail</span>
                      <span id="video-upload-progress-speed"></span>
                    </div>
                    <div className="pbar">
                      <i id="video-upload-progress-bar" style={{ width: "0%" }}></i>
                    </div>
                  </div>
                </div>
                <div className="note">
                  <i className="bi bi-info-circle-fill"></i>
                  Video and thumbnail are saved securely in the Video storage bucket.
                </div>
              </div>
              <div className="card" id="video-thumbnail-card">
                <div className="tn">
                  <div>
                    <h3 style={{ marginBottom: "8px", fontSize: "15.5px", gap: "24px" }}>
                      <i className="bi bi-image-fill" style={{ color: "var(--navy)" }}></i>
                      Video Thumbnail
                    </h3>
                    <div
                      className="dz"
                      id="thumbnail-dropzone"
                      tabIndex="0"
                      role="button"
                      aria-controls="thumbnail-file"
                    >
                      <input id="thumbnail-file" type="file" accept="image/jpeg,image/png" />
                      <i className="bi bi-image"></i>
                      <b style={{ fontWeight: "500" }}>
                        Upload Thumbnail
                      </b>
                      <small>
                        JPG or PNG
                      </small>
                      <strong className="file-name" id="thumbnail-file-name"></strong>
                    </div>
                  </div>
                  <div>
                    <div className="pvh">
                      Thumbnail Preview
                    </div>
                    <div className="pv thumbnail-preview">
                      <img id="thumbnail-preview-image" alt="" hidden />
                      <i className="bi bi-image" id="thumbnail-preview-placeholder"></i>
                    </div>
                    <small className="thumbnail-preview-name" id="thumbnail-preview-name">
                      Thumbnail name will use the video title.
                    </small>
                  </div>
                </div>
              </div>
            </div>
            <div className="stack">
              <div className="card">
                <h3 style={{ marginBottom: "8px" }}>
                  <i className="bi bi-play-btn-fill"></i>
                  Video Preview
                </h3>
                <div className="video-preview">
                  <video id="video-preview-player" controls playsInline hidden></video>
                  <div className="video-preview-placeholder" id="video-preview-placeholder">
                    <i className="bi bi-film"></i>
                    <span>Select a video file to preview it here.</span>
                  </div>
                </div>
              </div>
              <div className="card pub-c">
                <h3 style={{ marginBottom: "8px" }}>
                  <i className="bi bi-gear-fill" style={{ color: "#0a2f78" }}></i>
                  Publishing Options
                </h3>
                <div className="pub">
                  <label className="f" style={{ marginTop: "2px" }}>
                    Video Status
                    {" "}
                    <s>
                      *
                    </s>
                  </label>
                  {" "}
                  <label className="rd">
                    <input type="radio" name="p" value="Draft" />
                    <span className="c"></span>
                    <span>
                      <b>
                        Draft
                      </b>
                      <small>
                        Save as draft (not visible to students)
                      </small>
                    </span>
                  </label>
                  {" "}
                  <label className="rd">
                    <input type="radio" name="p" value="Published" defaultChecked />
                    <span className="c"></span>
                    <span>
                      <b>
                        Publish Now
                      </b>
                      <small>
                        Make this video available immediately
                      </small>
                    </span>
                  </label>
                  {" "}
                  <label className="rd">
                    <input type="radio" name="p" value="Scheduled" />
                    <span className="c"></span>
                    <span>
                      <b>
                        Schedule Publish
                      </b>
                      <small>
                        Set a future date and time
                      </small>
                    </span>
                  </label>
                </div>
                <div className="sd" id="video-schedule-field" hidden>
                  <label className="f" style={{ margin: "0" }}>
                    Schedule Date &amp; Time
                  </label>
                  <input className="in" id="video-schedule-at" type="datetime-local" />
                </div>
              </div>
              <div className="card">
                <h3 style={{ marginBottom: "6px" }}>
                  <i className="bi bi-gear-fill" style={{ color: "#0a2f78" }}></i>
                  Additional Settings
                </h3>
                <div className="sg">
                  <div className="tg">
                    <label className="sw">
                      <input type="checkbox" id="video-allow-download" />
                      <span></span>
                    </label>
                    <div>
                      <b>
                        Allow Download
                      </b>
                      <small>
                        Allow students to download this video
                      </small>
                    </div>
                  </div>
                  <div className="tg">
                    <label className="sw">
                      <input type="checkbox" id="video-enable-comments" />
                      <span></span>
                    </label>
                    <div>
                      <b>
                        Enable Comments
                      </b>
                      <small>
                        Allow students to comment
                      </small>
                    </div>
                  </div>
                  <div className="tg">
                    <label className="sw">
                      <input type="checkbox" id="video-featured" />
                      <span></span>
                    </label>
                    <div>
                      <b>
                        Featured Video
                      </b>
                      <small>
                        Show this video on homepage or featured section
                      </small>
                    </div>
                  </div>
                  <div className="tg">
                    <label className="sw">
                      <input type="checkbox" id="video-show-in-curriculum" defaultChecked />
                      <span></span>
                    </label>
                    <div>
                      <b>
                        Show in Course Curriculum
                      </b>
                      <small>
                        Include this video in selected courses
                      </small>
                    </div>
                  </div>
                </div>
              </div>
              <div className="btns">
                <button className="btn" id="save-video-draft" type="button">
                  <i className="bi bi-file-earmark-text"></i>
                  Save as Draft
                </button>
                <button className="btn p" id="publish-video" type="button">
                  <i className="bi bi-send"></i>
                  Publish Video
                </button>
              </div>
              <div className="upload-error" id="video-upload-error" role="alert" hidden></div>
            </div>
          </div>
        </div>
      </main>
      <div className="sr-only" id="video-upload-status" aria-live="polite"></div>
    </div>
  );
}

export default memo(UploadVideoPage);
