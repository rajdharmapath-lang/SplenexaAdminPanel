import { memo } from 'react';
import useLegacyScript from '../../legacy/useLegacyScript';
import init from './legacy';
import AccountMenu from '../../components/AccountMenu';
import './styles.css';

function VideosPage() {
  const ref = useLegacyScript(init);
  return (
    <div className="pg pg-videos" ref={ref}>
      <main>
        <div className="top">
          <label className="search">
            <i className="bi bi-search"></i>
            <input placeholder="Search videos, subjects, instructors..." />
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
                Video Management
                {" "}
                <i className="bi bi-play-circle-fill"></i>
              </h1>
              <p>
                Upload, organize and manage FMGE video content. Track views, watch time and student engagement.
              </p>
            </div>
            <div className="date">
              <i className="bi bi-calendar-event"></i>
              01 Apr 2024 - 30 Apr 2024
              {" "}
              <i className="bi bi-chevron-down" style={{ marginLeft: "8px" }}></i>
            </div>
          </div>
          <div className="g kpis">
            <div className="card kpi">
              <div className="ic">
                <i className="bi bi-camera-video-fill"></i>
              </div>
              <div>
                <h4>
                  Total Videos
                </h4>
                <div className="n">
                  1,482
                </div>
                <span className="up">
                  <i className="bi bi-arrow-up"></i>
                  {" "}
                  15%
                </span>
                {" "}
                <small>
                  +192 this month
                </small>
              </div>
            </div>
            <div className="card kpi">
              <div className="ic b">
                <i className="bi bi-eye-fill"></i>
              </div>
              <div>
                <h4>
                  Total Views
                </h4>
                <div className="n">
                  2,38,560
                </div>
                <span className="up">
                  <i className="bi bi-arrow-up"></i>
                  {" "}
                  28%
                </span>
                {" "}
                <small>
                  +52,480 this month
                </small>
              </div>
            </div>
            <div className="card kpi">
              <div className="ic b">
                <i className="bi bi-clock-fill"></i>
              </div>
              <div>
                <h4>
                  Total Watch Time
                </h4>
                <div className="n">
                  18,245 hrs
                </div>
                <span className="up">
                  <i className="bi bi-arrow-up"></i>
                  {" "}
                  32%
                </span>
                {" "}
                <small>
                  +4,432 hrs
                </small>
              </div>
            </div>
            <div className="card kpi">
              <div className="ic">
                <i className="bi bi-people-fill"></i>
              </div>
              <div>
                <h4>
                  Unique Viewers
                </h4>
                <div className="n">
                  12,480
                </div>
                <span className="up">
                  <i className="bi bi-arrow-up"></i>
                  {" "}
                  24%
                </span>
                {" "}
                <small>
                  +2,420 this month
                </small>
              </div>
            </div>
            <div className="card kpi">
              <div className="ic b">
                <i className="bi bi-cloud-arrow-up-fill"></i>
              </div>
              <div style={{ flex: "1" }}>
                <h4>
                  Storage Used
                </h4>
                <div className="n">
                  126 GB
                </div>
                <small style={{ color: "var(--ink)", fontSize: "11px" }}>
                  of 500 GB (25%)
                </small>
                <div className="sb">
                  <i></i>
                </div>
              </div>
            </div>
          </div>
          <div className="g row2">
            <div className="card">
              <div className="ch">
                <h3>
                  Video Views &amp; Watch Time Trend
                </h3>
                <select>
                  <option>
                    Last 30 Days
                  </option>
                </select>
              </div>
              <div className="lg">
                <span>
                  <i style={{ background: "#0a3b8c" }}></i>
                  Video Views
                </span>
                <span>
                  <i style={{ background: "#1ea7e8" }}></i>
                  Watch Time (Hours)
                </span>
              </div>
              <svg id="c1" viewBox="0 0 640 175"></svg>
            </div>
            <div className="card">
              <div className="ch">
                <h3>
                  Top Performing Videos
                </h3>
                <select>
                  <option>
                    Last 30 Days
                  </option>
                </select>
              </div>
              <div className="tp" id="tp"></div>
            </div>
          </div>
          <div className="g row3">
            <div className="card">
              <h3>
                Video Category Distribution
              </h3>
              <div className="donutbox">
                <div className="donut" id="video-category-donut">
                  <div>
                    <b id="video-category-total">0</b>
                    Videos
                  </div>
                </div>
                <div className="ds" id="video-category-legend"></div>
              </div>
            </div>
            <div className="card">
              <h3>
                Video Status
              </h3>
              <div className="donutbox">
                <div className="donut" id="video-status-donut">
                  <div>
                    <b id="video-status-total">0</b>
                    Videos
                  </div>
                </div>
                <div className="ds" id="video-status-legend"></div>
              </div>
            </div>
          </div>
          <div className="card">
            <div className="fl">
              <h3>
                All Videos
              </h3>
              <label className="fi s">
                <i className="bi bi-search"></i>
                <input placeholder="Search by title, subject, instructor..." />
              </label>
              <div className="fi sel" style={{ width: "136px" }}>
                All Subjects
                {" "}
                <i className="bi bi-chevron-down"></i>
              </div>
              <div className="fi sel" style={{ width: "128px" }}>
                All Status
                {" "}
                <i className="bi bi-chevron-down"></i>
              </div>
              <div className="fi sel" style={{ width: "136px" }}>
                Latest First
                {" "}
                <i className="bi bi-chevron-down"></i>
              </div>
              <button className="btn" id="upload-video-button" type="button">
                <i className="bi bi-plus-lg"></i>
                Upload Video
              </button>
            </div>
            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th><button className="sort-button" type="button" data-sort="createdAt">#</button></th>
                    <th><button className="sort-button" type="button" data-sort="thumbnailObjectPath">Thumbnail</button></th>
                    <th><button className="sort-button" type="button" data-sort="videoTitle">Video Title</button></th>
                    <th><button className="sort-button" type="button" data-sort="subject">Subject</button></th>
                    <th><button className="sort-button" type="button" data-sort="durationSeconds">Duration</button></th>
                    <th><button className="sort-button" type="button" data-sort="views">Views</button></th>
                    <th><button className="sort-button" type="button" data-sort="createdAt">Upload Date</button></th>
                    <th><button className="sort-button" type="button" data-sort="status">Status</button></th>
                    <th>
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody id="rows"></tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
      <dialog className="video-dialog preview-dialog" id="video-preview-dialog">
        <div className="video-dialog-heading">
          <h2>Video Preview</h2>
          <button
            aria-label="Close preview"
            className="video-dialog-close"
            id="close-video-preview"
            type="button"
          >
            <i className="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </div>
        <video controls id="video-preview-player" playsInline></video>
      </dialog>
    </div>
  );
}

export default memo(VideosPage);
