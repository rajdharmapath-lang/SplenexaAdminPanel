import {
  loadAdminStudyFileForEditor,
  saveAdminStudyFile,
  uploadAdminStudyFile,
} from '../../services/studyFileApi';
import { showAdminToast } from '../../services/adminToast';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export default function init(document, window, parent) {
  const form = document.getElementById('pdfForm');
  if (!form) return;

  const formError = document.getElementById('formError');
  const dropzone = document.getElementById('pdfDropzone');
  const fileInput = document.getElementById('studyFileInput');
  const areaType = document.getElementById('areaType');
  const previewArea = document.getElementById('previewArea');
  const previewPlaceholder = document.getElementById('previewPlaceholder');
  const previewCanvas = document.getElementById('previewCanvas');
  const previewImage = document.getElementById('previewImage');
  const previewError = document.getElementById('previewError');
  const previousPageButton = document.getElementById('prevPage');
  const nextPageButton = document.getElementById('nextPage');
  const zoomOutButton = document.getElementById('zoomOut');
  const zoomInButton = document.getElementById('zoomIn');
  const pageIndicator = document.getElementById('pageIndicator');
  const zoomLabel = document.getElementById('zoomLabel');
  const fileMeta = document.getElementById('fileMeta');
  const uploadProgress = document.getElementById('uploadProgress');
  const uploadProgressBar = document.getElementById('uploadProgressBar');
  const uploadProgressLabel = document.getElementById('uploadProgressLabel');
  const submitButton = document.getElementById('publishButton');
  const draftButton = document.getElementById('draftButton');
  const maxFileSize = 1024 * 1024 * 1024;
  const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const routeParams = new URLSearchParams(window.location.search);
  const fileId = routeParams.get('fileId');
  const isEdit = Boolean(fileId) && routeParams.get('mode') === 'edit';
  const isViewMode = Boolean(fileId) && !isEdit;
  let selectedFile = null;
  let existingFile = null;
  let existingPreviewUrl = null;
  let isSaving = false;
  let previewUrl = null;
  let previewTask = null;
  let previewDocument = null;
  let previewRenderTask = null;
  let previewGeneration = 0;
  let currentPage = 1;
  let zoom = 1;

  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

  if (routeParams.get('type') === 'image_pdf') {
    areaType.value = 'image_bank';
    document.querySelector('.heading h1').textContent = 'Upload Image File';
  }
  if (isEdit) {
    document.querySelector('.heading h1').textContent = 'Edit File';
    submitButton.textContent = 'Save Changes';
  }
  if (isViewMode) {
    document.querySelector('.heading h1').textContent = 'View File';
    draftButton.closest('.actions').hidden = true;
  }

  document.querySelectorAll('[data-fmge-back]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      parent.postMessage({ type: 'fmge-page', label: button.dataset.fmgeBack }, '*');
    });
  });

  const allowedTypes = () => areaType.value === 'pdf'
    ? ['application/pdf']
    : ['application/pdf', ...imageTypes];

  const allowedExtensions = () => areaType.value === 'pdf'
    ? '.pdf,application/pdf'
    : '.pdf,application/pdf,.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';

  function updatePreviewControls() {
    const imagePreviewReady = !previewImage.hidden && Boolean(previewImage.src);
    const pageCount = previewDocument?.numPages || (imagePreviewReady ? 1 : 0);
    pageIndicator.textContent = `${pageCount ? currentPage : 0} / ${pageCount}`;
    zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
    previousPageButton.disabled = !previewDocument || currentPage <= 1;
    nextPageButton.disabled = !previewDocument || currentPage >= pageCount;
    zoomOutButton.disabled = (!previewDocument && !imagePreviewReady) || zoom <= 0.5;
    zoomInButton.disabled = (!previewDocument && !imagePreviewReady) || zoom >= 2.5;
  }

  function clearPreview() {
    previewGeneration += 1;
    previewRenderTask?.cancel();
    previewRenderTask = null;
    previewTask?.destroy();
    previewTask = null;
    previewDocument?.destroy();
    previewDocument = null;
    if (previewUrl?.startsWith('blob:')) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    previewCanvas.hidden = true;
    previewCanvas.width = 0;
    previewCanvas.height = 0;
    previewImage.hidden = true;
    previewImage.removeAttribute('src');
    previewImage.style.transform = '';
    previewError.hidden = true;
    previewError.textContent = '';
    previewPlaceholder.hidden = false;
    previewPlaceholder.querySelector('span').textContent = 'Select a PDF or image to preview it here.';
    currentPage = 1;
    zoom = 1;
    updatePreviewControls();
  }

  function showPreviewError(error) {
    previewCanvas.hidden = true;
    previewImage.hidden = true;
    previewPlaceholder.hidden = true;
    previewError.textContent = `Unable to preview this file: ${error.message}`;
    previewError.hidden = false;
    updatePreviewControls();
  }

  async function renderPdfPage(pageNumber, generation = previewGeneration) {
    if (!previewDocument || generation !== previewGeneration) return;
    previewRenderTask?.cancel();
    const targetPage = Math.max(1, Math.min(previewDocument.numPages, pageNumber));
    currentPage = targetPage;
    updatePreviewControls();
    const page = await previewDocument.getPage(targetPage);
    if (generation !== previewGeneration) return;

    const unscaledViewport = page.getViewport({ scale: 1 });
    const fitScale = Math.min(1, Math.max(0.1, (previewArea.clientWidth - 48) / unscaledViewport.width));
    const viewport = page.getViewport({ scale: fitScale * zoom });
    const outputScale = window.devicePixelRatio || 1;
    const context = previewCanvas.getContext('2d');
    previewCanvas.width = Math.ceil(viewport.width * outputScale);
    previewCanvas.height = Math.ceil(viewport.height * outputScale);
    previewCanvas.style.width = `${viewport.width}px`;
    previewCanvas.style.height = `${viewport.height}px`;
    previewCanvas.hidden = false;
    previewImage.hidden = true;
    previewPlaceholder.hidden = true;
    pageIndicator.textContent = `Loading ${targetPage} / ${previewDocument.numPages}`;

    const renderTask = page.render({
      canvasContext: context,
      viewport,
      transform: outputScale === 1 ? null : [outputScale, 0, 0, outputScale, 0, 0],
    });
    previewRenderTask = renderTask;
    try {
      await renderTask.promise;
    } catch (error) {
      if (error.name === 'RenderingCancelledException') return;
      throw error;
    }
    if (generation !== previewGeneration) return;
    currentPage = targetPage;
    previewRenderTask = null;
    updatePreviewControls();
  }

  async function loadPreview(fileOrUrl) {
    clearPreview();
    const generation = previewGeneration;
    const remoteUrl = typeof fileOrUrl === 'string';
    selectedFile = remoteUrl ? null : fileOrUrl;
    previewPlaceholder.querySelector('span').textContent = 'Loading preview…';
    try {
      previewUrl = remoteUrl ? fileOrUrl : URL.createObjectURL(fileOrUrl);
      const isPdf = remoteUrl
        ? existingFile?.mimeType === 'application/pdf'
        : fileOrUrl.type === 'application/pdf';
      if (isPdf) {
        previewTask = pdfjsLib.getDocument({ url: previewUrl });
        previewDocument = await previewTask.promise;
        if (generation !== previewGeneration) return;
        await renderPdfPage(1, generation);
      } else {
        previewImage.onload = updatePreviewControls;
        previewImage.onerror = () => showPreviewError(new Error('The image could not be decoded.'));
        previewImage.src = previewUrl;
        previewImage.hidden = false;
        previewPlaceholder.hidden = true;
        updatePreviewControls();
      }
    } catch (error) {
      if (generation === previewGeneration) showPreviewError(error);
    }
  }

  function adjustZoom(amount) {
    zoom = Math.max(0.5, Math.min(2.5, Math.round((zoom + amount) * 100) / 100));
    updatePreviewControls();
    if (previewDocument) {
      renderPdfPage(currentPage).catch(showPreviewError);
    } else if (selectedFile) {
      previewImage.style.transform = `scale(${zoom})`;
    }
  }

  function updateFileType() {
    fileInput.accept = allowedExtensions();
    document.getElementById('fileTypeLabel').textContent = areaType.value === 'pdf'
      ? 'Select a PDF file'
      : 'Select a PDF, JPG, PNG or WebP file';
    if (selectedFile && !allowedTypes().includes(selectedFile.type)) {
      selectedFile = null;
      fileInput.value = '';
      fileMeta.textContent = 'Select a file supported by the selected Area Type.';
      clearPreview();
    } else if (existingFile && !selectedFile) {
      if (areaType.value === existingFile.areaType && existingPreviewUrl) {
        loadPreview(existingPreviewUrl).catch(showPreviewError);
      } else {
        clearPreview();
        fileMeta.textContent = 'Select a replacement file to use the changed Area Type.';
      }
    }
  }

  function validateSelectedFile(file) {
    if (!file) return 'Choose a file to upload.';
    if (file.size < 1 || file.size > maxFileSize) return 'Files must be larger than 0 bytes and no larger than 1 GB.';
    if (!allowedTypes().includes(file.type)) {
      return areaType.value === 'pdf'
        ? 'Select a PDF file for the PDF Area Type.'
        : 'Select a PDF, JPG, PNG or WebP file for the Image Bank Area Type.';
    }
    return '';
  }

  function setSelectedFile(file) {
    selectedFile = file;
    const error = validateSelectedFile(file);
    if (error) {
      selectedFile = null;
      fileInput.value = '';
      fileMeta.textContent = error;
      clearPreview();
      return;
    }
    fileMeta.textContent = `${file.name} · ${(file.size / (1024 * 1024)).toFixed(2)} MB`;
    loadPreview(file);
  }

  areaType.addEventListener('change', updateFileType);
  fileInput.addEventListener('change', () => setSelectedFile(fileInput.files[0]));
  previousPageButton.addEventListener('click', () => renderPdfPage(currentPage - 1).catch(showPreviewError));
  nextPageButton.addEventListener('click', () => renderPdfPage(currentPage + 1).catch(showPreviewError));
  zoomOutButton.addEventListener('click', () => adjustZoom(-0.25));
  zoomInButton.addEventListener('click', () => adjustZoom(0.25));
  dropzone.addEventListener('dragover', (event) => {
    if (isViewMode) return;
    event.preventDefault();
    dropzone.classList.add('dragover');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', (event) => {
    if (isViewMode) return;
    event.preventDefault();
    dropzone.classList.remove('dragover');
    const file = event.dataTransfer.files[0];
    if (!file) return;
    try {
      const transfer = new DataTransfer();
      transfer.items.add(file);
      fileInput.files = transfer.files;
    } catch (error) {
      formError.textContent = `Unable to select the dropped file: ${error.message}`;
      return;
    }
    setSelectedFile(file);
  });

  document.querySelectorAll('[data-command]').forEach((button) => {
    button.addEventListener('click', () => {
      const command = button.dataset.command;
      if (command === 'createLink') {
        const url = window.prompt('Enter link URL');
        if (url) document.execCommand(command, false, url);
      } else {
        document.execCommand(command, false);
      }
    });
  });

  document.getElementById('publishingStatus').addEventListener('change', (event) => {
    const scheduleField = document.getElementById('scheduleField');
    scheduleField.hidden = event.target.value !== 'Scheduled';
  });

  function showError(message) {
    formError.textContent = message;
    formError.classList.add('visible');
    formError.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function validateForm(status) {
    const title = document.getElementById('materialTitle').value.trim();
    const subject = document.getElementById('subject').value.trim();
    const editorText = document.getElementById('description').innerText.trim();
    const scheduled = status === 'Scheduled';
    const scheduleDate = document.getElementById('scheduleDate').value;
    const fileError = validateSelectedFile(selectedFile);

    if (!title || !subject) return 'Enter a material title and subject.';
    if (!areaType.value) return 'Select an Area Type.';
    if (fileError && (!isEdit || selectedFile)) return fileError;
    if (editorText.length < 20) return 'Description must be at least 20 characters.';
    if (scheduled && (!scheduleDate || new Date(scheduleDate) <= new Date())) {
      return 'Choose a future publish date and time.';
    }
    return '';
  }

  async function saveFile(status) {
    if (isSaving || isViewMode) return;
    formError.textContent = '';
    formError.classList.remove('visible');
    const validationError = validateForm(status);
    if (validationError) {
      showError(validationError);
      return;
    }

    const title = document.getElementById('materialTitle').value.trim();
    const subject = document.getElementById('subject').value.trim();
    const scheduled = document.getElementById('publishingStatus').value === 'Scheduled';
    const scheduleDate = document.getElementById('scheduleDate').value;
    const metadata = {
      areaType: areaType.value,
      subject,
      materialTitle: title,
      instructor: document.getElementById('instructor').value.trim(),
      description: document.getElementById('description').innerText.trim(),
      allowDownload: document.getElementById('allowDownload').checked,
      showInCurriculum: document.getElementById('showCurriculum').checked,
      featuredMaterial: document.getElementById('featuredMaterial').checked,
      enableComments: document.getElementById('enableComments').checked,
      publishingStatus: status,
      scheduledAt: status === 'Scheduled' ? new Date(scheduleDate).toISOString() : null,
    };

    isSaving = true;
    submitButton.disabled = true;
    draftButton.disabled = true;
    uploadProgress.hidden = isEdit && !selectedFile;
    uploadProgressBar.value = 0;
    uploadProgressLabel.textContent = isEdit && !selectedFile ? 'Saving changes…' : 'Preparing upload…';
    try {
      const onProgress = (uploaded, total) => {
        const percentage = total ? Math.floor((uploaded / total) * 100) : 0;
        uploadProgressBar.value = percentage;
        uploadProgressLabel.textContent = `Uploading ${percentage}%`;
      };
      const result = isEdit
        ? await saveAdminStudyFile(existingFile.id, selectedFile, metadata, existingFile, window, onProgress)
        : await uploadAdminStudyFile(selectedFile, metadata, window, onProgress);
      uploadProgressLabel.textContent = isEdit ? 'Changes saved' : 'Upload complete';
      const savedTitle = result.file?.materialTitle || title;
      showAdminToast(
        status === 'Published'
          ? `${savedTitle} published successfully.`
          : `${savedTitle} uploaded successfully.`,
        'success',
      );
      document.getElementById('savedTitle').textContent = isEdit
        ? 'Changes Saved'
        : status === 'Draft'
          ? 'Draft Saved'
          : 'File Uploaded';
      document.getElementById('savedMessage').textContent =
        `${result.file?.materialTitle || title} was ${isEdit ? 'updated' : 'uploaded'} successfully.`;
      const savedModal = document.getElementById('savedModal');
      savedModal.hidden = false;
      savedModal.classList.add('visible');
    } catch (error) {
      showError(error.message);
      uploadProgressLabel.textContent = 'Upload failed';
    } finally {
      isSaving = false;
      submitButton.disabled = false;
      draftButton.disabled = false;
    }
  }

  draftButton.addEventListener('click', () => saveFile('Draft'));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    saveFile(document.getElementById('publishingStatus').value);
  });

  document.querySelectorAll('#savedModal [data-close]').forEach((button) => {
    button.addEventListener('click', () => {
      const savedModal = document.getElementById('savedModal');
      savedModal.classList.remove('visible');
      savedModal.hidden = true;
    });
  });

  function setReadOnlyMode(readOnly) {
    [
      '#materialTitle',
      '#subject',
      '#areaType',
      '#instructor',
      '#publishingStatus',
      '#scheduleDate',
      '#description',
      '#allowDownload',
      '#showCurriculum',
      '#featuredMaterial',
      '#enableComments',
      '#studyFileInput',
      '#draftButton',
      '#publishButton',
      '[data-command]',
    ].forEach((selector) => {
      document.querySelectorAll(selector).forEach((element) => {
        if ('disabled' in element) element.disabled = readOnly;
      });
    });
    document.getElementById('description').contentEditable = readOnly ? 'false' : 'true';
    dropzone.classList.toggle('read-only', readOnly);
  }

  async function loadExistingFile() {
    const result = await loadAdminStudyFileForEditor(fileId, window);
    existingFile = result.file;
    existingPreviewUrl = result.previewUrl;
    document.getElementById('materialTitle').value = existingFile.materialTitle;
    if (![...document.getElementById('subject').options].some((option) => option.value === existingFile.subject)) {
      const option = document.createElement('option');
      option.value = existingFile.subject;
      option.textContent = existingFile.subject;
      document.getElementById('subject').appendChild(option);
    }
    document.getElementById('subject').value = existingFile.subject;
    areaType.value = existingFile.areaType;
    document.getElementById('instructor').value = existingFile.instructor || '';
    document.getElementById('publishingStatus').value = existingFile.publishingStatus;
    document.getElementById('scheduleField').hidden = existingFile.publishingStatus !== 'Scheduled';
    if (existingFile.scheduledAt) {
      const scheduledDate = new Date(existingFile.scheduledAt);
      scheduledDate.setMinutes(scheduledDate.getMinutes() - scheduledDate.getTimezoneOffset());
      document.getElementById('scheduleDate').value = scheduledDate.toISOString().slice(0, 16);
    }
    document.getElementById('description').textContent = existingFile.description || '';
    document.getElementById('allowDownload').checked = existingFile.allowDownload;
    document.getElementById('showCurriculum').checked = existingFile.showInCurriculum;
    document.getElementById('featuredMaterial').checked = existingFile.featuredMaterial;
    document.getElementById('enableComments').checked = existingFile.enableComments;
    updateFileType();
    fileMeta.textContent = existingFile.uploadStatus === 'uploaded'
      ? `${existingFile.originalFileName} · ${(existingFile.fileSize / (1024 * 1024)).toFixed(2)} MB`
      : 'Upload pending — choose a file to complete this upload.';
    if (isViewMode) setReadOnlyMode(true);
  }

  updateFileType();
  if (fileId) {
    if (isViewMode) setReadOnlyMode(true);
    loadExistingFile().catch((error) => showError(error.message));
  }
}
