import {
  getAdminVideoPreview,
  loadAdminVideos,
  updateAdminVideo,
  uploadAdminVideo,
} from '../../services/videoApi';
import { showAdminToast } from '../../services/adminToast';
import { navigate } from '../../routes';

const VIDEO_MIME_BY_EXTENSION = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  avi: 'video/x-msvideo',
  mkv: 'video/x-matroska',
};
const THUMBNAIL_MIME_BY_EXTENSION = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};
const MAX_VIDEO_SIZE = 10 * 1024 * 1024 * 1024;
const MAX_VIDEO_DURATION_SECONDS = 2 * 60 * 60;
const MAX_THUMBNAIL_SIZE = 10 * 1024 * 1024;

export default function init(document, window) {
  const videoDropzone = document.getElementById('video-dropzone');
  const videoFileInput = document.getElementById('video-file');
  const videoFileName = document.getElementById('video-file-name');
  const videoStatus = document.getElementById('video-upload-status');
  const videoTitle = document.getElementById('video-title');
  const subject = document.getElementById('video-subject');
  const instructor = document.getElementById('video-instructor');
  const accessType = document.getElementById('video-access-type');
  const durationInput = document.getElementById('video-edit-duration');
  const durationWrap = document.getElementById('video-edit-duration-wrap');
  const description = document.getElementById('video-description');
  const videoPreviewPlayer = document.getElementById('video-preview-player');
  const videoPreviewPlaceholder = document.getElementById('video-preview-placeholder');
  const thumbnailDropzone = document.getElementById('thumbnail-dropzone');
  const thumbnailFileInput = document.getElementById('thumbnail-file');
  const thumbnailFileName = document.getElementById('thumbnail-file-name');
  const thumbnailPreviewImage = document.getElementById('thumbnail-preview-image');
  const thumbnailPreviewPlaceholder = document.getElementById('thumbnail-preview-placeholder');
  const thumbnailPreviewName = document.getElementById('thumbnail-preview-name');
  const scheduleField = document.getElementById('video-schedule-field');
  const scheduleAt = document.getElementById('video-schedule-at');
  const allowDownload = document.getElementById('video-allow-download');
  const enableComments = document.getElementById('video-enable-comments');
  const featuredVideo = document.getElementById('video-featured');
  const showInCurriculum = document.getElementById('video-show-in-curriculum');
  const saveDraftButton = document.getElementById('save-video-draft');
  const publishButton = document.getElementById('publish-video');
  const uploadError = document.getElementById('video-upload-error');
  const uploadProgressLabel = document.getElementById('video-upload-progress-label');
  const uploadProgressBar = document.getElementById('video-upload-progress-bar');
  const uploadName = document.getElementById('video-upload-name');
  const root = document.body;
  const backButton = document.getElementById('back-to-videos');
  const pageTitle = document.getElementById('video-page-title');
  const pageSubtitle = document.getElementById('video-page-subtitle');
  const editVideoId = new URLSearchParams(window.location.search).get('videoId');
  const cleanups = [];
  let selectedVideoFile = null;
  let selectedThumbnailFile = null;
  let videoPreviewUrl = null;
  let thumbnailPreviewUrl = null;
  let durationSeconds = null;
  let isSaving = false;
  let editingVideo = null;

  const listen = (element, type, handler) => {
    element.addEventListener(type, handler);
    cleanups.push(() => element.removeEventListener(type, handler));
  };
  const extensionOf = (file) => file.name.split('.').pop()?.toLowerCase();
  const statusRadios = Array.from(document.querySelectorAll('input[name="p"]'));

  function setSelectedStatus(status) {
    const radio = statusRadios.find((item) => item.value === status);
    if (!radio) throw new Error(`Unsupported video status: ${status}`);
    radio.checked = true;
    setScheduleVisibility(status);
  }

  function toLocalDateTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  }

  async function loadVideoForEdit() {
    root.classList.add('is-editing-video');
    pageTitle.textContent = 'Edit Video';
    pageSubtitle.textContent = 'Update video details, access settings and publishing status.';
    durationWrap.hidden = false;
    saveDraftButton.hidden = true;
    publishButton.disabled = true;
    videoStatus.textContent = 'Loading video details…';

    try {
      const videos = await loadAdminVideos(window);
      const video = videos.find((item) => item.id === editVideoId);
      if (!video) throw new Error('The selected video could not be found.');
      if (video.uploadStatus !== 'uploaded') {
        throw new Error('Wait for the video upload to finish before editing it.');
      }

      const preview = await getAdminVideoPreview(video.id, window);
      editingVideo = video;
      videoTitle.value = video.videoTitle || '';
      if (!Array.from(subject.options).some((option) => option.value === video.subject)) {
        const existingSubject = document.createElement('option');
        existingSubject.value = video.subject;
        existingSubject.textContent = video.subject;
        subject.appendChild(existingSubject);
      }
      subject.value = video.subject || '';
      instructor.value = video.instructor || '';
      accessType.value = video.accessType || 'Paid';
      durationSeconds = Number(video.durationSeconds);
      durationInput.value = String(durationSeconds);
      description.textContent = video.description || '';
      allowDownload.checked = video.allowDownload === true;
      enableComments.checked = video.enableComments === true;
      featuredVideo.checked = video.featuredVideo === true;
      showInCurriculum.checked = video.showInCurriculum === true;
      setSelectedStatus(video.publishingStatus || 'Draft');
      scheduleAt.value = video.scheduledAt ? toLocalDateTime(video.scheduledAt) : '';
      videoPreviewPlayer.src = preview.url;
      videoPreviewPlayer.hidden = false;
      videoPreviewPlaceholder.hidden = true;
      videoPreviewPlayer.load();
      uploadName.textContent = video.originalVideoFileName || video.videoTitle;
      uploadProgressLabel.textContent = 'Existing video — file replacement is not available in edit mode.';
      uploadProgressBar.style.width = '100%';
      videoStatus.textContent = 'Video details loaded. Edit the values and save your changes.';
      updateThumbnailName();
      publishButton.disabled = false;
    } catch (error) {
      showError(`Unable to load video details. ${error.message}`);
    }
  }

  function updateThumbnailName() {
    const name = videoTitle.value.trim();
    thumbnailPreviewName.textContent = name
      ? `Thumbnail name: ${name}`
      : 'Thumbnail name will use the video title.';
    thumbnailPreviewImage.alt = name ? `${name} thumbnail` : 'Video thumbnail preview';
  }

  function clearVideoPreview() {
    if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    videoPreviewUrl = null;
    videoPreviewPlayer.pause();
    videoPreviewPlayer.removeAttribute('src');
    videoPreviewPlayer.load();
    videoPreviewPlayer.hidden = true;
    videoPreviewPlaceholder.hidden = false;
  }

  function clearThumbnailPreview() {
    if (thumbnailPreviewUrl) URL.revokeObjectURL(thumbnailPreviewUrl);
    thumbnailPreviewUrl = null;
    thumbnailPreviewImage.removeAttribute('src');
    thumbnailPreviewImage.hidden = true;
    thumbnailPreviewPlaceholder.hidden = false;
  }

  function showVideoFile(file) {
    if (!file) return;
    durationSeconds = null;
    const extension = extensionOf(file);
    const expectedMimeType = VIDEO_MIME_BY_EXTENSION[extension];
    const reportedMimeType = file.type.toLowerCase();
    const mimeType = !reportedMimeType || reportedMimeType === 'application/octet-stream'
      ? expectedMimeType
      : reportedMimeType;
    if (!expectedMimeType || mimeType !== expectedMimeType) {
      selectedVideoFile = null;
      durationSeconds = null;
      videoFileName.textContent = '';
      clearVideoPreview();
      videoStatus.textContent = 'Please choose an MP4, MOV, AVI, or MKV video.';
      return;
    }
    if (file.size < 1 || file.size > MAX_VIDEO_SIZE) {
      selectedVideoFile = null;
      durationSeconds = null;
      videoFileName.textContent = '';
      clearVideoPreview();
      videoStatus.textContent = 'The selected video must be larger than 0 bytes and no larger than 10 GB.';
      return;
    }

    selectedVideoFile = file;
    durationSeconds = null;
    videoFileName.textContent = `${file.name} (${(file.size / 1024 / 1024 / 1024).toFixed(2)} GB)`;
    uploadName.textContent = file.name;
    videoStatus.textContent = `Video selected: ${file.name}`;
    clearVideoPreview();
    videoPreviewUrl = URL.createObjectURL(file);
    videoPreviewPlayer.src = videoPreviewUrl;
    videoPreviewPlayer.hidden = false;
    videoPreviewPlaceholder.hidden = true;
    videoPreviewPlayer.load();
  }

  function showThumbnailFile(file) {
    if (!file) return;
    const extension = extensionOf(file);
    const expectedMimeType = THUMBNAIL_MIME_BY_EXTENSION[extension];
    const reportedMimeType = file.type.toLowerCase();
    const mimeType = !reportedMimeType || reportedMimeType === 'application/octet-stream'
      ? expectedMimeType
      : reportedMimeType;
    if (!expectedMimeType || mimeType !== expectedMimeType) {
      selectedThumbnailFile = null;
      thumbnailFileName.textContent = '';
      clearThumbnailPreview();
      videoStatus.textContent = 'Please choose a JPG or PNG thumbnail.';
      return;
    }
    if (file.size < 1 || file.size > MAX_THUMBNAIL_SIZE) {
      selectedThumbnailFile = null;
      thumbnailFileName.textContent = '';
      clearThumbnailPreview();
      videoStatus.textContent = 'The thumbnail must be larger than 0 bytes and no larger than 10 MB.';
      return;
    }

    selectedThumbnailFile = file;
    if (thumbnailPreviewUrl) URL.revokeObjectURL(thumbnailPreviewUrl);
    thumbnailPreviewUrl = URL.createObjectURL(file);
    thumbnailPreviewImage.src = thumbnailPreviewUrl;
    thumbnailPreviewImage.hidden = false;
    thumbnailPreviewPlaceholder.hidden = true;
    thumbnailFileName.textContent = file.name;
  }

  function setScheduleVisibility(status) {
    const isScheduled = status === 'Scheduled';
    scheduleField.hidden = !isScheduled;
    scheduleAt.required = isScheduled;
    if (isScheduled) {
      const localNow = new Date();
      localNow.setMinutes(localNow.getMinutes() - localNow.getTimezoneOffset());
      scheduleAt.min = localNow.toISOString().slice(0, 16);
    }
  }

  function showError(message) {
    uploadError.textContent = message;
    uploadError.hidden = false;
    videoStatus.textContent = message;
    uploadError.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function setProgress(uploadedBytes, totalBytes, phase) {
    const percentage = totalBytes ? Math.floor((uploadedBytes / totalBytes) * 100) : 0;
    uploadProgressBar.style.width = `${percentage}%`;
    uploadProgressLabel.textContent = `${phase}: ${percentage}%`;
  }

  async function saveVideo(status) {
    if (isSaving) return;
    uploadError.textContent = '';
    uploadError.hidden = true;

    const title = videoTitle.value.trim();
    const videoDescription = description.innerText.trim();
    if (!title || title.length > 180) {
      showError('Enter a video title no longer than 180 characters.');
      videoTitle.focus();
      return;
    }
    if (!subject.value) {
      showError('Select a subject for this video.');
      subject.focus();
      return;
    }
    if (!['Paid', 'Free'].includes(accessType.value)) {
      showError('Choose whether this video is Paid or Free.');
      accessType.focus();
      return;
    }
    if (!editingVideo && !selectedVideoFile) {
      showError('Choose a video file before saving.');
      videoDropzone.focus();
      return;
    }
    const duration = editingVideo ? Number(durationInput.value) : durationSeconds;
    if (!Number.isSafeInteger(duration) || duration < 1 || duration > MAX_VIDEO_DURATION_SECONDS) {
      showError('Video duration must be between 1 second and 2 hours.');
      if (editingVideo) durationInput.focus();
      else videoDropzone.focus();
      return;
    }
    if (!editingVideo && !selectedThumbnailFile) {
      showError('Choose a JPG or PNG thumbnail before saving.');
      thumbnailDropzone.focus();
      return;
    }
    if (!editingVideo && videoDescription.length < 20) {
      showError('Description must be at least 20 characters.');
      description.focus();
      return;
    }
    if (status === 'Scheduled' && (!scheduleAt.value || new Date(scheduleAt.value) <= new Date())) {
      showError('Choose a future publish date and time.');
      scheduleAt.focus();
      return;
    }

    const metadata = {
      subject: subject.value,
      videoTitle: title,
      instructor: instructor.value.trim(),
      accessType: accessType.value,
      description: videoDescription,
      durationSeconds: duration,
      publishingStatus: status,
      scheduledAt: status === 'Scheduled' ? new Date(scheduleAt.value).toISOString() : null,
      allowDownload: allowDownload.checked,
      showInCurriculum: showInCurriculum.checked,
      featuredVideo: featuredVideo.checked,
      enableComments: enableComments.checked,
    };

    isSaving = true;
    saveDraftButton.disabled = true;
    publishButton.disabled = true;
    uploadProgressBar.style.width = '0%';
    uploadProgressLabel.textContent = 'Preparing secure upload…';
    try {
      if (editingVideo) {
        const updated = await updateAdminVideo(editingVideo.id, metadata, window);
        videoStatus.textContent = `${updated.videoTitle} was updated successfully.`;
        showAdminToast(`"${updated.videoTitle}" was updated.`, 'success');
        navigate('fmge-videos');
        return;
      }

      const result = await uploadAdminVideo(
        selectedVideoFile,
        selectedThumbnailFile,
        metadata,
        window,
        setProgress,
      );
      uploadProgressBar.style.width = '100%';
      uploadProgressLabel.textContent = 'Upload complete';
      const savedTitle = result.video?.videoTitle || title;
      videoStatus.textContent = `${savedTitle} was uploaded and saved as ${status}.`;
      showAdminToast(
        status === 'Published'
          ? `${savedTitle} published successfully.`
          : `${savedTitle} uploaded successfully.`,
        'success',
      );
    } catch (error) {
      uploadProgressLabel.textContent = 'Upload failed';
      showError(error.message);
    } finally {
      isSaving = false;
      saveDraftButton.disabled = false;
      publishButton.disabled = false;
    }
  }

  listen(videoDropzone, 'click', (event) => {
    if (event.target !== videoFileInput) videoFileInput.click();
  });
  listen(videoDropzone, 'keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      videoFileInput.click();
    }
  });
  listen(videoFileInput, 'change', () => showVideoFile(videoFileInput.files[0]));
  ['dragenter', 'dragover'].forEach((type) => listen(videoDropzone, type, (event) => {
    event.preventDefault();
    videoDropzone.classList.add('dragover');
  }));
  ['dragleave', 'drop'].forEach((type) => listen(videoDropzone, type, (event) => {
    event.preventDefault();
    videoDropzone.classList.remove('dragover');
  }));
  listen(videoDropzone, 'drop', (event) => showVideoFile(event.dataTransfer.files[0]));

  listen(thumbnailDropzone, 'click', (event) => {
    if (event.target !== thumbnailFileInput) thumbnailFileInput.click();
  });
  listen(thumbnailDropzone, 'keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      thumbnailFileInput.click();
    }
  });
  listen(thumbnailFileInput, 'change', () => showThumbnailFile(thumbnailFileInput.files[0]));
  ['dragenter', 'dragover'].forEach((type) => listen(thumbnailDropzone, type, (event) => {
    event.preventDefault();
    thumbnailDropzone.classList.add('dragover');
  }));
  ['dragleave', 'drop'].forEach((type) => listen(thumbnailDropzone, type, (event) => {
    event.preventDefault();
    thumbnailDropzone.classList.remove('dragover');
  }));
  listen(thumbnailDropzone, 'drop', (event) => showThumbnailFile(event.dataTransfer.files[0]));

  listen(videoTitle, 'input', updateThumbnailName);
  listen(videoPreviewPlayer, 'loadedmetadata', () => {
    if (Number.isFinite(videoPreviewPlayer.duration)) {
      const loadedDuration = Math.ceil(videoPreviewPlayer.duration);
      if (loadedDuration < 1 || loadedDuration > MAX_VIDEO_DURATION_SECONDS) {
        selectedVideoFile = null;
        durationSeconds = null;
        videoFileInput.value = '';
        videoFileName.textContent = '';
        clearVideoPreview();
        videoStatus.textContent = 'Choose a video no longer than 2 hours.';
        return;
      }
      durationSeconds = loadedDuration;
    }
  });
  document.querySelectorAll('input[name="p"]').forEach((radio) => {
    listen(radio, 'change', () => setScheduleVisibility(radio.value));
  });
  listen(saveDraftButton, 'click', () => saveVideo('Draft'));
  listen(publishButton, 'click', () => {
    const status = document.querySelector('input[name="p"]:checked')?.value || 'Published';
    saveVideo(status);
  });
  listen(backButton, 'click', () => navigate('fmge-videos'));

  setScheduleVisibility(document.querySelector('input[name="p"]:checked')?.value || 'Published');
  updateThumbnailName();
  if (editVideoId) {
    const publishLabel = Array.from(publishButton.childNodes)
      .find((node) => node.nodeType === 3);
    if (publishLabel) publishLabel.textContent = ' Save Changes';
    void loadVideoForEdit();
  }

  return () => {
    cleanups.forEach((cleanup) => cleanup());
    if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    if (thumbnailPreviewUrl) URL.revokeObjectURL(thumbnailPreviewUrl);
  };
}
