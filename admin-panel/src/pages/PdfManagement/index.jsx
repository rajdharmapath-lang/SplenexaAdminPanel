import { memo, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useLegacyScript from '../../legacy/useLegacyScript';
import init from './legacy';
import AccountMenu from '../../components/AccountMenu';
import { requestAdminConfirmation } from '../../services/adminConfirmation';
import { showAdminToast } from '../../services/adminToast';
import { navigate } from '../../routes';
import { deleteAdminStudyFile, loadAdminStudyFiles } from '../../services/studyFileApi';
import './styles.css';

const SUBJECT_COLORS = [
  '#0a56a8', '#2da6f0', '#1fb57f', '#f9a823', '#f44f4f', '#8b4fe0',
  '#0f766e', '#e879f9', '#64748b', '#e11d48', '#65a30d', '#d97706',
];
const STATUS_COLORS = {
  Published: '#12b27a',
  'Upload pending': '#f9a823',
  Draft: '#2d88f0',
  Scheduled: '#8b4fe0',
};

function getFileStatus(file) {
  return file.uploadStatus === 'pending' ? 'Upload pending' : file.publishingStatus || 'Unknown';
}

function getDistribution(files, getLabel, getColor) {
  const counts = new Map();
  files.forEach((file) => {
    const label = getLabel(file);
    counts.set(label, (counts.get(label) || 0) + 1);
  });

  let end = 0;
  const segments = [...counts.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([label, count], index) => {
      const start = end;
      end += (count / files.length) * 100;
      return {
        label,
        count,
        color: getColor(label, index),
        percentage: Math.round((count / files.length) * 100),
        start,
        end,
      };
    });

  return {
    total: files.length,
    segments,
    gradient: segments.length
      ? `conic-gradient(${segments.map((segment) => `${segment.color} ${segment.start}% ${segment.end}%`).join(', ')})`
      : '#e3eef6',
  };
}

function DistributionCard({ title, distribution }) {
  return (
    <div className="card">
      <h3>{title}</h3>
      <div className="donutbox">
        <div
          className="donut"
          role="img"
          aria-label={`${distribution.total} files in ${title}`}
          style={{ background: distribution.gradient }}
        >
          <div>
            <b>{distribution.total}</b>
            Files
          </div>
        </div>
        <div className="ds distribution-list">
          {distribution.segments.length ? distribution.segments.map((segment) => (
            <div key={segment.label}>
              <i style={{ background: segment.color }}></i>
              <span>{segment.label}</span>
              <b>{segment.count}</b>
              <span>({segment.percentage}%)</span>
            </div>
          )) : <p className="distribution-empty">No files available.</p>}
        </div>
      </div>
    </div>
  );
}

function PdfManagementPage() {
  const ref = useLegacyScript(init);
  const actionMenuRef = useRef(null);
  const [files, setFiles] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [busyFileId, setBusyFileId] = useState('');
  const [search, setSearch] = useState('');
  const [sortDirection, setSortDirection] = useState('desc');
  const [openActions, setOpenActions] = useState(null);

  useEffect(() => {
    let active = true;
    loadAdminStudyFiles(window)
      .then((result) => {
        if (active) setFiles(result);
      })
      .catch((error) => {
        if (active) {
          setLoadError(error.message);
          showAdminToast(`Unable to load files. ${error.message}`);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!openActions) return undefined;

    function dismissMenu(event) {
      if (event.type === 'keydown') {
        if (event.key === 'Escape') setOpenActions(null);
        return;
      }
      if (
        actionMenuRef.current?.contains(event.target) ||
        (event.target instanceof Element && event.target.closest('[data-file-action-trigger]'))
      ) {
        return;
      }
      setOpenActions(null);
    }

    const closeOnViewportChange = () => setOpenActions(null);
    document.addEventListener('pointerdown', dismissMenu);
    document.addEventListener('keydown', dismissMenu);
    window.addEventListener('resize', closeOnViewportChange);
    window.addEventListener('scroll', closeOnViewportChange, true);
    return () => {
      document.removeEventListener('pointerdown', dismissMenu);
      document.removeEventListener('keydown', dismissMenu);
      window.removeEventListener('resize', closeOnViewportChange);
      window.removeEventListener('scroll', closeOnViewportChange, true);
    };
  }, [openActions]);

  async function deleteFile(file) {
    let confirmed;
    try {
      confirmed = await requestAdminConfirmation(
        `Delete "${file.materialTitle}" and its stored attachment?`,
      );
    } catch (error) {
      showAdminToast(error.message);
      return;
    }
    if (!confirmed) return;

    setBusyFileId(file.id);
    try {
      await deleteAdminStudyFile(file.id, window);
      setFiles((current) => current.filter((item) => item.id !== file.id));
      showAdminToast(`"${file.materialTitle}" was deleted.`, 'success');
    } catch (error) {
      showAdminToast(`Unable to delete "${file.materialTitle}". ${error.message}`);
    } finally {
      setBusyFileId('');
    }
  }

  function openFile(file, mode) {
    navigate(`fmge-upload-pdf?fileId=${encodeURIComponent(file.id)}&mode=${mode}`);
  }

  function toggleActions(event, file) {
    const rect = event.currentTarget.getBoundingClientRect();
    const edge = 8;
    const gap = 4;
    const menuWidth = Math.min(140, window.innerWidth - edge * 2);
    const menuHeight = 72;
    const left = Math.max(
      edge,
      Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - edge),
    );
    const top = rect.bottom + menuHeight + gap <= window.innerHeight - edge
      ? rect.bottom + gap
      : Math.max(edge, rect.top - menuHeight - gap);

    setOpenActions((current) =>
      current?.file.id === file.id ? null : { file, left, top },
    );
  }

  const visibleFiles = files.filter((file) =>
    `${file.materialTitle} ${file.subject} ${file.areaType} ${file.publishingStatus}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  ).sort((left, right) => {
    const leftDate = Date.parse(left.createdAt);
    const rightDate = Date.parse(right.createdAt);
    const leftTime = Number.isFinite(leftDate) ? leftDate : 0;
    const rightTime = Number.isFinite(rightDate) ? rightDate : 0;
    return sortDirection === 'asc' ? leftTime - rightTime : rightTime - leftTime;
  });
  const subjectDistribution = getDistribution(
    files,
    (file) => file.subject || 'Unspecified',
    (_subject, index) => SUBJECT_COLORS[index % SUBJECT_COLORS.length],
  );
  const statusDistribution = getDistribution(
    files,
    getFileStatus,
    (status) => STATUS_COLORS[status] || '#64748b',
  );
  return (
    <div className="pg pg-pdf-management" ref={ref}>
      <main>
        <div className="top">
          <label className="search">
            <i className="bi bi-search"></i>
            <input placeholder="Search files, topics..." />
          </label>
          <div className="r">
            <div className="bell">
              <i className="bi bi-bell"></i>
              <em>
                6
              </em>
            </div>
            <AccountMenu />
          </div>
        </div>
        <div className="wrap">
          <div className="hd">
            <div>
              <h1>
                File Management
                {" "}
                <i className="bi bi-file-earmark-pdf-fill"></i>
              </h1>
              <p>
                Upload, organize and manage FMGE study files. Track downloads and student engagement.
              </p>
            </div>
            <div className="date">
              <i className="bi bi-calendar-event"></i>
              01 Apr 2024 - 30 Apr 2024
              {" "}
              <i className="bi bi-chevron-down"></i>
            </div>
          </div>
          <div className="g kpis">
            <div className="card kpi">
              <div className="ic">
                <i className="bi bi-file-earmark-pdf-fill"></i>
              </div>
              <div>
                <h4>
                  Total Files
                </h4>
                <div className="n">
                  {files.length}
                </div>
                <span className="up">
                  <i className="bi bi-arrow-up"></i>
                  {" "}
                  18%
                </span>
                {" "}
                <small>
                  +104 this month
                </small>
              </div>
            </div>
            <div className="card kpi">
              <div className="ic b">
                <i className="bi bi-download"></i>
              </div>
              <div>
                <h4>
                  Total Downloads
                </h4>
                <div className="n">
                  1,84,260
                </div>
                <span className="up">
                  <i className="bi bi-arrow-up"></i>
                  {" "}
                  26%
                </span>
                {" "}
                <small>
                  +32,480 this month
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
                  3,42,580
                </div>
                <span className="up">
                  <i className="bi bi-arrow-up"></i>
                  {" "}
                  21%
                </span>
                {" "}
                <small>
                  +44,210 this month
                </small>
              </div>
            </div>
            <div className="card kpi">
              <div className="ic">
                <i className="bi bi-people-fill"></i>
              </div>
              <div>
                <h4>
                  Unique Readers
                </h4>
                <div className="n">
                  18,920
                </div>
                <span className="up">
                  <i className="bi bi-arrow-up"></i>
                  {" "}
                  24%
                </span>
                {" "}
                <small>
                  +3,120 this month
                </small>
              </div>
            </div>
            <div className="card kpi">
              <div className="ic b">
                <i className="bi bi-cloud-arrow-up-fill"></i>
              </div>
              <div>
                <h4>
                  Storage Used
                </h4>
                <div className="n">
                  42 GB
                </div>
                <small style={{ color: "var(--ink)" }}>
                  of 200 GB (21%)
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
                  File Views &amp; Download Trend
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
                  File Views
                </span>
                <span>
                  <i style={{ background: "#1ea7e8" }}></i>
                  Downloads
                </span>
              </div>
              <svg className="trend-svg" viewBox="0 0 640 214" role="img" aria-label="File views and downloads trend">
                <g className="grid">
                  <path d="M48 22H575M48 54H575M48 86H575M48 118H575M48 150H575"></path>
                  <path d="M48 22V150M82 22V150M116 22V150M150 22V150M184 22V150M218 22V150M252 22V150M286 22V150M320 22V150M354 22V150M388 22V150M422 22V150M456 22V150M490 22V150M524 22V150M558 22V150"></path>
                </g>
                <g>
                  <text x="40" y="26" textAnchor="end">
                    10K
                  </text>
                  <text x="40" y="58" textAnchor="end">
                    8K
                  </text>
                  <text x="40" y="90" textAnchor="end">
                    6K
                  </text>
                  <text x="40" y="122" textAnchor="end">
                    4K
                  </text>
                  <text x="40" y="154" textAnchor="end">
                    0
                  </text>
                  <text x="588" y="26">
                    500
                  </text>
                  <text x="588" y="58">
                    400
                  </text>
                  <text x="588" y="90">
                    300
                  </text>
                  <text x="588" y="122">
                    200
                  </text>
                  <text x="588" y="154">
                    0
                  </text>
                  <text x="48" y="177" textAnchor="middle">
                    Apr 1
                  </text>
                  <text x="116" y="177" textAnchor="middle">
                    Apr 5
                  </text>
                  <text x="218" y="177" textAnchor="middle">
                    Apr 10
                  </text>
                  <text x="320" y="177" textAnchor="middle">
                    Apr 15
                  </text>
                  <text x="422" y="177" textAnchor="middle">
                    Apr 20
                  </text>
                  <text x="524" y="177" textAnchor="middle">
                    Apr 25
                  </text>
                  <text x="558" y="177" textAnchor="middle">
                    Apr 30
                  </text>
                </g>
                <g className="bar">
                  <path d="M54 150V132H66V150ZM88 150V123H100V150ZM122 150V114H134V150ZM156 150V105H168V150ZM190 150V119H202V150ZM224 150V98H236V150ZM258 150V108H270V150ZM292 150V84H304V150ZM326 150V104H338V150ZM360 150V93H372V150ZM394 150V76H406V150ZM428 150V88H440V150ZM462 150V69H474V150ZM496 150V55H508V150ZM530 150V44H542V150ZM564 150V52H576V150Z"></path>
                </g>
                <path className="line" d="M60 126L94 117L128 105L162 97L196 91L230 77L264 91L298 81L332 86L366 72L400 68L434 56L468 62L502 44L536 51L570 31"></path>
                <g className="dot">
                  <circle cx="60" cy="126" r="3"></circle>
                  <circle cx="94" cy="117" r="3"></circle>
                  <circle cx="128" cy="105" r="3"></circle>
                  <circle cx="162" cy="97" r="3"></circle>
                  <circle cx="196" cy="91" r="3"></circle>
                  <circle cx="230" cy="77" r="3"></circle>
                  <circle cx="264" cy="91" r="3"></circle>
                  <circle cx="298" cy="81" r="3"></circle>
                  <circle cx="332" cy="86" r="3"></circle>
                  <circle cx="366" cy="72" r="3"></circle>
                  <circle cx="400" cy="68" r="3"></circle>
                  <circle cx="434" cy="56" r="3"></circle>
                  <circle cx="468" cy="62" r="3"></circle>
                  <circle cx="502" cy="44" r="3"></circle>
                  <circle cx="536" cy="51" r="3"></circle>
                  <circle cx="570" cy="31" r="3"></circle>
                </g>
              </svg>
            </div>
            <div className="card">
              <div className="ch">
                <h3>
                  Top Performing Files
                </h3>
                <select>
                  <option>
                    Last 30 Days
                  </option>
                </select>
              </div>
              <svg className="performance-svg" viewBox="0 0 640 214" role="img" aria-label="Top performing files">
                <g>
                  <rect className="thumb" x="0" y="12" width="58" height="34" rx="3"></rect>
                  <rect className="thumb" x="0" y="52" width="58" height="34" rx="3"></rect>
                  <rect className="thumb" x="0" y="92" width="58" height="34" rx="3"></rect>
                  <rect className="thumb" x="0" y="132" width="58" height="34" rx="3"></rect>
                  <rect className="thumb" x="0" y="172" width="58" height="34" rx="3"></rect>
                  <text x="29" y="34" textAnchor="middle" fill="#fff">
                    File
                  </text>
                  <text x="29" y="74" textAnchor="middle" fill="#fff">
                    File
                  </text>
                  <text x="29" y="114" textAnchor="middle" fill="#fff">
                    File
                  </text>
                  <text x="29" y="154" textAnchor="middle" fill="#fff">
                    File
                  </text>
                  <text x="29" y="194" textAnchor="middle" fill="#fff">
                    File
                  </text>
                  <text x="72" y="33">
                    Rapid Revision Notes
                  </text>
                  <text x="72" y="73">
                    Medicine Important Topics
                  </text>
                  <text x="72" y="113">
                    FMGE Previous Papers
                  </text>
                  <text x="72" y="153">
                    Pathology Quick Notes
                  </text>
                  <text x="72" y="193">
                    Pharmacology Essential Topics
                  </text>
                  <rect className="bar" x="285" y="18" width="205" height="21"></rect>
                  <rect className="bar alt" x="285" y="58" width="154" height="21"></rect>
                  <rect className="bar light" x="285" y="98" width="113" height="21"></rect>
                  <rect className="bar pale" x="285" y="138" width="91" height="21"></rect>
                  <rect className="bar soft" x="285" y="178" width="66" height="21"></rect>
                  <text x="500" y="33">
                    18,456 views
                  </text>
                  <text x="449" y="73">
                    13,920 views
                  </text>
                  <text x="408" y="113">
                    10,542 views
                  </text>
                  <text x="386" y="153">
                    8,820 views
                  </text>
                  <text x="361" y="193">
                    6,410 views
                  </text>
                </g>
              </svg>
            </div>
          </div>
          <div className="g row3">
            <DistributionCard title="Subject Distribution" distribution={subjectDistribution} />
            <DistributionCard title="File Status" distribution={statusDistribution} />
          </div>
          <div className="card">
            <div className="fl">
              <h3>
                All Files
              </h3>
              <label className="fi">
                <i className="bi bi-search"></i>
                <input
                  placeholder="Search files..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <div className="fi sel">
                All Status
                {" "}
                <i className="bi bi-chevron-down"></i>
              </div>
              <select
                className="fi sel sort-select"
                aria-label="Sort by upload date"
                value={sortDirection}
                onChange={(event) => setSortDirection(event.target.value)}
              >
                <option value="desc">Newest First (DESC)</option>
                <option value="asc">Oldest First (ASC)</option>
              </select>
              <button className="btn" id="create-pdf-button" type="button">
                <i className="bi bi-plus-lg"></i>
                Create File
              </button>
            </div>
            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th>
                      #
                    </th>
                    <th>
                      File Name
                    </th>
                    <th>
                      Subject
                    </th>
                    <th>Area Type</th>
                    <th>File Size</th>
                    <th>
                      Upload Date
                    </th>
                    <th>
                      Status
                    </th>
                    <th>
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loadError ? (
                    <tr><td colSpan="8" role="alert">{loadError}</td></tr>
                  ) : (
                    <>
                      {visibleFiles.length ? visibleFiles.map((file, index) => {
                    const status = getFileStatus(file);
                    const statusClass = file.uploadStatus === 'pending'
                      ? 'pending'
                      : status === 'Published'
                        ? 'ok'
                        : status === 'Draft'
                          ? 'draft'
                          : '';
                    return (
                      <tr key={file.id}>
                        <td>{index + 1}</td>
                        <td>{file.materialTitle}</td>
                        <td>{file.subject}</td>
                        <td>{file.areaType === 'image_bank' ? 'Image Bank' : file.areaType === 'pdf' ? 'PDF' : 'Unknown'}</td>
                        <td>{(file.fileSize / (1024 * 1024)).toFixed(2)} MB</td>
                        <td>{new Date(file.createdAt).toLocaleDateString()}</td>
                        <td><span className={`pill ${statusClass}`}>{status}</span></td>
                        <td className="acts">
                          <button
                            className="icon-action"
                            type="button"
                            title="View file"
                            aria-label={`View ${file.materialTitle}`}
                            onClick={() => openFile(file, 'view')}
                          >
                            <i className="bi bi-eye" aria-hidden="true"></i>
                          </button>
                          <button
                            className="icon-action"
                            type="button"
                            title="More actions"
                            aria-label={`More actions for ${file.materialTitle}`}
                            aria-haspopup="menu"
                            aria-expanded={openActions?.file.id === file.id}
                            data-file-action-trigger
                            onClick={(event) => toggleActions(event, file)}
                          >
                              <i className="bi bi-three-dots-vertical" aria-hidden="true"></i>
                          </button>
                          <span className="download-note">
                            Download {file.allowDownload ? 'enabled' : 'disabled'}
                          </span>
                        </td>
                      </tr>
                    );
                      }) : (
                        <tr><td colSpan="8">{search ? 'No matching files.' : 'No files uploaded yet.'}</td></tr>
                      )}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
      {openActions
        ? createPortal(
            <div
              ref={actionMenuRef}
              className="file-actions-popover"
              id="file-actions-menu"
              role="menu"
              style={{ left: openActions.left, top: openActions.top }}
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const file = openActions.file;
                  setOpenActions(null);
                  openFile(file, 'edit');
                }}
              >
                Edit
              </button>
              <button
                type="button"
                role="menuitem"
                className="danger"
                disabled={busyFileId === openActions.file.id}
                onClick={() => {
                  const file = openActions.file;
                  setOpenActions(null);
                  void deleteFile(file);
                }}
              >
                Delete
              </button>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

export default memo(PdfManagementPage);
