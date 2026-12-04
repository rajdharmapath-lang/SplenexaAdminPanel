// Behaviour carried over from the original HTML page.
import { loadAdminCatalog, saveAdminCatalog } from '../../services/questionBankApi';
import { navigate } from '../../routes';
import { showAdminToast } from '../../services/adminToast';

export default async function init(document, window) {
  try {
    const catalog = await loadAdminCatalog(window);
    window.sessionStorage.setItem('fmge-question-bank-products', JSON.stringify(catalog.products));
    window.sessionStorage.setItem('fmge-question-bank-subjects', JSON.stringify(catalog.subjects));
    window.sessionStorage.setItem('fmge-question-bank-questions', JSON.stringify(catalog.questions));
  } catch (error) {
    console.error('Could not load Question Bank data for the question editor.', error);
    showAdminToast('Question Bank data could not be loaded. The question editor is unavailable. ' + error.message);
    return;
  }

  const params = new URLSearchParams(window.location.search || window.location.hash.split('?')[1] || '');
  const editIndex = params.get('edit');
  const isEditing = /^\d+$/.test(editIndex || '');
  const readQuestion = () => {
    try {
      const questions = JSON.parse(window.sessionStorage.getItem('fmge-question-bank-questions') || '[]');
      return isEditing ? questions[Number(editIndex)] : null;
    } catch (error) {
      console.error('Could not load the question for editing.', error);
      return null;
    }
  };
  const existingQuestion = readQuestion();
  const product = existingQuestion?.product || params.get('product') || '';
  let productId = existingQuestion?.productId || params.get('productId') || '';
  const subject = existingQuestion?.subject || params.get('subject') || '';
  const topic = existingQuestion?.topic || params.get('topic') || '';
  const hasQuestionContext = Boolean(product && subject);
  const productSelect = document.getElementById('product-type');
  const subjectSelect = document.getElementById('subject');
  const topicSelect = document.getElementById('topic');

  function setSelectValue(select, value) {
    if (!select || !value) return;
    let option = Array.from(select.options).find(item => item.textContent.trim() === value);
    if (!option) {
      option = document.createElement('option');
      option.textContent = value;
      option.value = value;
      select.appendChild(option);
    }
    select.value = value;
  }

  setSelectValue(productSelect, product);
  setSelectValue(subjectSelect, subject);
  setSelectValue(topicSelect, topic);

  function setMetadataValue(select, value) {
    const display = document.getElementById(`${select.id}-value`);
    if (display) {
      display.textContent = value || 'Not set';
      display.style.display = 'block';
    }
    if (select && value) select.style.display = 'none';
    if (select && value) select.value = value;
  }

  if (hasQuestionContext) {
    document.querySelector('.pg-add-question')?.classList.add('has-question-context');
    setMetadataValue(productSelect, product);
    setMetadataValue(subjectSelect, subject);
    if (topic) setMetadataValue(topicSelect, topic);
    else {
      document.getElementById('topic').closest('div')?.parentElement?.setAttribute('hidden', '');
    }
  }

  if (isEditing) {
    document.body.classList.add('is-editing-question');
    document.querySelector('.pg-add-question')?.classList.add('is-editing-question');
    document.getElementById('question-page-title').textContent = 'Edit Question';
    document.getElementById('question-breadcrumb-label').textContent = 'Edit Question';
  }

  document.getElementById('back-to-question-bank').onclick = () => {
    const query = new URLSearchParams();
    if (product) query.set('product', product);
    if (productId) query.set('productId', productId);
    if (subject) query.set('subject', subject);
    if (topic) query.set('topic', topic);
    const queryString = query.toString();
    navigate(`fmge-question-bank${queryString ? `?${queryString}` : ''}`);
  };

  const editorFonts = [
    'Poppins', 'Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Source Sans 3', 'Nunito',
    'Raleway', 'Merriweather', 'Playfair Display', 'Oswald', 'Ubuntu', 'Libre Baskerville', 'Fira Sans',
    'Manrope', 'DM Sans', 'Work Sans', 'Rubik', 'Bebas Neue', 'Cabin', 'Comfortaa', 'Dosis', 'Exo 2',
    'IBM Plex Sans', 'Josefin Sans', 'Karla', 'Mukta', 'Noto Sans', 'Pacifico', 'Quicksand',
    'Space Grotesk', 'Titillium Web', 'Varela Round', 'ABeeZee', 'Abel', 'Abril Fatface', 'Alegreya',
    'Alegreya Sans', 'Alfa Slab One', 'Amatic SC', 'Archivo', 'Archivo Black', 'Arimo', 'Asap',
    'Barlow', 'Barlow Condensed', 'Bitter', 'Bodoni Moda', 'Cairo', 'Cardo', 'Chakra Petch',
    'Cinzel', 'Cormorant Garamond', 'Crimson Text', 'DM Serif Display', 'Dancing Script',
    'EB Garamond', 'Figtree', 'Fjalla One', 'Frank Ruhl Libre', 'Heebo', 'Hind', 'Inconsolata',
    'Indie Flower', 'Instrument Sans', 'Jost', 'Kanit', 'Libre Franklin', 'Lora', 'M PLUS 1',
    'M PLUS Rounded 1c', 'Mada', 'Maven Pro', 'Merriweather Sans', 'Mulish', 'Nanum Gothic',
    'Newsreader', 'Onest', 'Outfit', 'Oxygen', 'PT Sans', 'PT Serif', 'Prompt', 'Public Sans',
    'Questrial', 'Red Hat Display', 'Roboto Condensed', 'Roboto Mono', 'Saira', 'Signika',
    'Slabo 27px', 'Spectral', 'Spline Sans', 'Tajawal', 'Teko', 'Urbanist', 'Vollkorn',
    'Yanone Kaffeesatz', 'Zilla Slab', 'Arial', 'Georgia', 'Times New Roman', 'Courier New'
  ];
  const systemFonts = new Set(['Arial', 'Georgia', 'Times New Roman', 'Courier New']);
  const loadedFonts = new Set();
  function loadEditorFont(font) {
    if (systemFonts.has(font) || loadedFonts.has(font)) return;
    const fontLink = document.createElement('link');
    fontLink.rel = 'stylesheet';
    fontLink.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font).replace(/%20/g, '+')}&display=swap`;
    document.head.appendChild(fontLink);
    loadedFonts.add(font);
  }
  function loadEditorFonts(editor) {
    editor.querySelectorAll('[style*="font-family"],font[face]').forEach(node => {
      const family = node.style.fontFamily || node.getAttribute('face') || '';
      const selectedFont = family.split(',')[0].replace(/["']/g, '').trim();
      if (editorFonts.includes(selectedFont)) loadEditorFont(selectedFont);
    });
  }
  loadEditorFont('Poppins');

  const editorActions = [
    ['bold', '<b>B</b>', 'Bold'], ['italic', '<i>I</i>', 'Italic'],
    ['underline', '<u>U</u>', 'Underline'], ['strikeThrough', '<s>S</s>', 'Strikethrough']
  ];
  function editorToolbar() {
    return editorActions.map(action => `<button type="button" data-command="${action[0]}" title="${action[2]}">${action[1]}</button>`).join('') +
      '<span class="sep"></span>' +
      `<select class="font-select" data-command="fontName" title="Font family">${editorFonts.map(font => `<option value="${font}">${font}</option>`).join('')}</select>` +
      '<select class="size-select" data-command="fontSize" title="Font size"><option value="8">8</option><option value="9">9</option><option value="10">10</option><option value="11">11</option><option value="12">12</option><option value="14" selected>14</option><option value="16">16</option><option value="18">18</option><option value="20">20</option><option value="24">24</option><option value="28">28</option><option value="32">32</option><option value="36">36</option><option value="40">40</option><option value="48">48</option></select>' +
      '<span class="sep image-toolbar-control"></span>' +
      '<select class="image-toolbar-control" data-image-setting="width" title="Image width" aria-label="Image width"><option value="25%">25% width</option><option value="50%">50% width</option><option value="75%">75% width</option><option value="100%">Full width</option></select>' +
      '<select class="image-toolbar-control" data-image-setting="crop" title="Image crop" aria-label="Image crop"><option value="natural">Original crop</option><option value="1 / 1">Square crop</option><option value="4 / 3">4:3 crop</option><option value="16 / 9">16:9 crop</option></select>' +
      '<select class="image-toolbar-control" data-image-setting="align" title="Image position" aria-label="Image position"><option value="left">Align left</option><option value="center">Center</option><option value="right">Align right</option></select>' +
      '<span class="sep"></span>' +
      '<button type="button" data-command="justifyLeft" title="Align left"><i class="bi bi-text-left"></i></button><button type="button" data-command="justifyCenter" title="Align center"><i class="bi bi-text-center"></i></button><button type="button" data-command="justifyRight" title="Align right"><i class="bi bi-text-right"></i></button><button type="button" data-command="justifyFull" title="Justify"><i class="bi bi-justify"></i></button>' +
      '<span class="sep"></span>' +
      '<button type="button" data-command="insertUnorderedList" title="Bulleted list"><i class="bi bi-list-ul"></i></button><button type="button" data-command="insertOrderedList" title="Numbered list"><i class="bi bi-list-ol"></i></button><button type="button" data-command="superscript" title="Superscript">x<sup>2</sup></button><button type="button" data-command="subscript" title="Subscript">x<sub>2</sub></button><label class="color-control highlight-color-control" title="Highlight color"><i class="bi bi-highlighter"></i><input type="color" data-command="hiliteColor" value="#fff29a" aria-label="Highlight color"></label>' +
      '<label class="color-control" title="Text color"><input type="color" data-command="foreColor" value="#0b2a5e" aria-label="Text color"></label><button type="button" data-command="createLink" title="Insert link"><i class="bi bi-link-45deg"></i></button><button type="button" data-table-command aria-expanded="false" title="Insert styled table"><i class="bi bi-table"></i></button><button type="button" data-command="undo" title="Undo"><i class="bi bi-arrow-counterclockwise"></i></button><button type="button" data-command="redo" title="Redo"><i class="bi bi-arrow-clockwise"></i></button>';
  }
  function insertEditorTable(editor, rows, columns, style, savedRange) {
    const styles = { blue: 'editor-table-blue', striped: 'editor-table-striped', minimal: 'editor-table-minimal' };
    if (!Number.isInteger(rows) || rows < 1 || rows > 10 || !Number.isInteger(columns) || columns < 1 || columns > 10 || !styles[style]) return false;
    let html = `<table class="editor-table ${styles[style]}"><thead><tr>`;
    for (let column = 0; column < columns; column += 1) html += `<th>Header ${column + 1}</th>`;
    html += '</tr></thead><tbody>';
    for (let row = 0; row < rows - 1; row += 1) {
      html += '<tr>';
      for (let column = 0; column < columns; column += 1) html += '<td>Cell</td>';
      html += '</tr>';
    }
    const selection = window.getSelection();
    editor.focus();
    if (savedRange && selection) {
      selection.removeAllRanges();
      selection.addRange(savedRange);
    }
    document.execCommand('insertHTML', false, `${html}</tbody></table>`);
    return true;
  }
  function wireEditor(toolbar, editor) {
    toolbar.innerHTML = editorToolbar();
    let savedRange = null;
    let selectedImage = null;
    const editorFrame = editor.closest('.ed');
    const resizeHandle = document.createElement('button');
    resizeHandle.type = 'button';
    resizeHandle.className = 'image-resize-handle';
    resizeHandle.setAttribute('aria-label', 'Resize selected image');
    resizeHandle.title = 'Drag to resize image';
    resizeHandle.hidden = true;
    editorFrame.appendChild(resizeHandle);
    const saveSelection = () => {
      const selection = window.getSelection();
      if (selection?.rangeCount && editor.contains(selection.getRangeAt(0).commonAncestorContainer)) {
        savedRange = selection.getRangeAt(0).cloneRange();
      }
    };
    const restoreSelection = () => {
      if (!savedRange) return;
      const selection = window.getSelection();
      editor.focus();
      selection.removeAllRanges();
      selection.addRange(savedRange);
    };
    const applyInlineStyle = (property, value) => {
      restoreSelection();
      const selection = window.getSelection();
      if (!selection?.rangeCount) return;
      const range = selection.getRangeAt(0);
      if (!editor.contains(range.commonAncestorContainer)) return;
      if (range.collapsed) {
        const span = document.createElement('span');
        span.style.setProperty(property, value);
        const marker = document.createTextNode('\u200b');
        span.appendChild(marker);
        range.insertNode(span);
        const caret = document.createRange();
        caret.setStart(marker, 1);
        caret.collapse(true);
        selection.removeAllRanges();
        selection.addRange(caret);
      } else {
        const fragment = range.extractContents();
        const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_TEXT);
        const textNodes = [];
        while (walker.nextNode()) {
          if (walker.currentNode.nodeValue) textNodes.push(walker.currentNode);
        }
        textNodes.forEach(textNode => {
          const span = document.createElement('span');
          span.style.setProperty(property, value);
          textNode.parentNode.replaceChild(span, textNode);
          span.appendChild(textNode);
        });
        const firstNode = fragment.firstChild;
        const lastNode = fragment.lastChild;
        range.insertNode(fragment);
        if (firstNode && lastNode) {
          const formattedRange = document.createRange();
          formattedRange.setStartBefore(firstNode);
          formattedRange.setEndAfter(lastNode);
          selection.removeAllRanges();
          selection.addRange(formattedRange);
        }
      }
      saveSelection();
    };
    const syncToolbarFromSelection = () => {
      const selection = window.getSelection();
      const anchor = selection?.anchorNode;
      const element = anchor?.nodeType === 1 ? anchor : anchor?.parentElement;
      if (!element || !editor.contains(element)) return;
      const fontNode = element.closest('[style*="font-family"],font[face]');
      const fontValue = fontNode?.style.fontFamily || fontNode?.getAttribute('face');
      if (fontValue) {
        const selectedFont = fontValue.split(',')[0].replace(/["']/g, '').trim().toLowerCase();
        const matchingFont = Array.from(toolbar.querySelector('.font-select').options)
          .find(option => option.value.toLowerCase() === selectedFont);
        if (matchingFont) toolbar.querySelector('.font-select').value = matchingFont.value;
      }
      const sizeNode = element.closest('[style*="font-size"]');
      const fontSize = Number.parseFloat(sizeNode?.style.fontSize || '');
      const sizeControl = toolbar.querySelector('.size-select');
      if (Number.isFinite(fontSize) && Array.from(sizeControl.options).some(option => Number(option.value) === fontSize)) {
        sizeControl.value = String(fontSize);
      }
    };
    const saveSelectionAndSyncToolbar = () => {
      saveSelection();
      syncToolbarFromSelection();
    };
    const updateImageControlValues = image => {
      const widthControl = toolbar.querySelector('[data-image-setting="width"]');
      const cropControl = toolbar.querySelector('[data-image-setting="crop"]');
      const alignControl = toolbar.querySelector('[data-image-setting="align"]');
      widthControl.querySelector('[data-custom-width]')?.remove();
      const bounds = image.getBoundingClientRect();
      const containerWidth = image.parentElement?.getBoundingClientRect().width || editor.clientWidth;
      const width = image.style.width || `${Math.round((bounds.width / containerWidth) * 100)}%`;
      let widthOption = Array.from(widthControl.options).find(option => option.value === width);
      if (!widthOption) {
        widthOption = document.createElement('option');
        widthOption.value = width;
        widthOption.textContent = width.endsWith('%') ? `${width} width` : 'Custom width';
        widthOption.dataset.customWidth = 'true';
        widthControl.appendChild(widthOption);
      }
      widthControl.value = width;
      const crop = image.style.aspectRatio || 'natural';
      cropControl.value = Array.from(cropControl.options).some(option => option.value === crop)
        ? crop
        : 'natural';
      alignControl.value = image.style.marginLeft === 'auto'
        ? (image.style.marginRight === 'auto' ? 'center' : 'right')
        : 'left';
    };
    const positionResizeHandle = () => {
      if (!selectedImage || !editorFrame.contains(selectedImage)) {
        resizeHandle.hidden = true;
        return;
      }
      resizeHandle.hidden = false;
      const imageBounds = selectedImage.getBoundingClientRect();
      const frameBounds = editorFrame.getBoundingClientRect();
      resizeHandle.style.left = `${imageBounds.right - frameBounds.left - 7}px`;
      resizeHandle.style.top = `${imageBounds.bottom - frameBounds.top - 7}px`;
    };
    const clearSelectedImage = () => {
      selectedImage?.classList.remove('editor-image-selected');
      selectedImage = null;
      toolbar.classList.remove('has-selected-image');
      resizeHandle.hidden = true;
    };
    const setSelectedImage = image => {
      clearSelectedImage();
      selectedImage = image;
      selectedImage.classList.add('editor-image-selected');
      toolbar.classList.add('has-selected-image');
      updateImageControlValues(selectedImage);
      positionResizeHandle();
    };
    resizeHandle.addEventListener('pointerdown', event => {
      if (!selectedImage) return;
      event.preventDefault();
      event.stopPropagation();
      const image = selectedImage;
      const startX = event.clientX;
      const startWidth = image.getBoundingClientRect().width;
      const containerWidth = image.parentElement?.getBoundingClientRect().width || editor.clientWidth;
      const updateWidth = moveEvent => {
        const width = Math.max(48, Math.min(containerWidth, startWidth + moveEvent.clientX - startX));
        image.style.width = `${Math.round((width / containerWidth) * 100)}%`;
        image.style.maxWidth = '100%';
        image.style.height = 'auto';
        updateImageControlValues(image);
        positionResizeHandle();
      };
      const finishResize = () => {
        window.removeEventListener('pointermove', updateWidth);
        window.removeEventListener('pointerup', finishResize);
        window.removeEventListener('pointercancel', finishResize);
      };
      window.addEventListener('pointermove', updateWidth);
      window.addEventListener('pointerup', finishResize, { once: true });
      window.addEventListener('pointercancel', finishResize, { once: true });
    });
    editor.addEventListener('click', event => {
      const image = event.target.closest('img');
      if (image && editor.contains(image)) setSelectedImage(image);
      else clearSelectedImage();
    });
    editor.addEventListener('input', positionResizeHandle);
    editorFrame.addEventListener('scroll', positionResizeHandle);
    window.addEventListener('scroll', positionResizeHandle, true);
    window.addEventListener('resize', positionResizeHandle);
    editor.addEventListener('mouseup', saveSelectionAndSyncToolbar);
    editor.addEventListener('keyup', saveSelectionAndSyncToolbar);
    toolbar.querySelectorAll('[data-command]').forEach(control => control.addEventListener('mousedown', event => {
      if (control.tagName === 'SELECT' || control.type === 'color') saveSelection();
      else event.preventDefault();
    }));
    toolbar.querySelectorAll('[data-image-setting]').forEach(control => {
      control.addEventListener('mousedown', saveSelection);
      control.addEventListener('change', () => {
        if (!selectedImage) return;
        if (control.dataset.imageSetting === 'width') {
          selectedImage.style.width = control.value;
          selectedImage.style.maxWidth = '100%';
          selectedImage.style.height = 'auto';
        } else if (control.dataset.imageSetting === 'crop') {
          if (control.value === 'natural') {
            selectedImage.style.removeProperty('aspect-ratio');
            selectedImage.style.removeProperty('object-fit');
            selectedImage.style.height = 'auto';
          } else {
            selectedImage.style.aspectRatio = control.value;
            selectedImage.style.objectFit = 'cover';
            selectedImage.style.height = 'auto';
          }
        } else if (control.dataset.imageSetting === 'align') {
          selectedImage.style.display = 'block';
          selectedImage.style.marginTop = '10px';
          selectedImage.style.marginBottom = '10px';
          selectedImage.style.marginLeft = control.value === 'center' || control.value === 'right' ? 'auto' : '0';
          selectedImage.style.marginRight = control.value === 'center' ? 'auto' : '0';
        }
      });
    });
    const tableButton = toolbar.querySelector('[data-table-command]');
    const tablePanel = document.createElement('div');
    tablePanel.className = 'editor-table-menu';
    tablePanel.hidden = true;
    tablePanel.innerHTML = '<label>Rows<input type="number" min="1" max="10" step="1" value="2" aria-label="Table rows"></label><label>Columns<input type="number" min="1" max="10" step="1" value="2" aria-label="Table columns"></label><label>Style<select aria-label="Table style"><option value="blue">Blue header</option><option value="striped">Striped rows</option><option value="minimal">Minimal lines</option></select></label><button type="button" data-insert-editor-table>Insert table</button>';
    toolbar.appendChild(tablePanel);
    tableButton.addEventListener('mousedown', event => {
      event.preventDefault();
      saveSelection();
    });
    tableButton.addEventListener('click', () => {
      tablePanel.hidden = !tablePanel.hidden;
      tableButton.setAttribute('aria-expanded', String(!tablePanel.hidden));
    });
    tablePanel.querySelector('[data-insert-editor-table]').addEventListener('click', () => {
      const rows = tablePanel.querySelector('input[aria-label="Table rows"]');
      const columns = tablePanel.querySelector('input[aria-label="Table columns"]');
      if (!rows.reportValidity() || !columns.reportValidity()) return;
      const inserted = insertEditorTable(editor, rows.valueAsNumber, columns.valueAsNumber, tablePanel.querySelector('select').value, savedRange);
      if (!inserted) return;
      savedRange = null;
      tablePanel.hidden = true;
      tableButton.setAttribute('aria-expanded', 'false');
    });
    toolbar.addEventListener('click', event => {
      const control = event.target.closest('[data-command]');
      if (!control || control.tagName === 'SELECT' || control.type === 'color') return;
      editor.focus();
      let value = control.dataset.value;
      if (control.dataset.command === 'createLink') value = window.prompt('Enter URL');
      if (control.dataset.command === 'createLink' && !value) return;
      document.execCommand(control.dataset.command, false, value || null);
      saveSelection();
    });
    toolbar.addEventListener('change', event => {
      const control = event.target.closest('[data-command]');
      if (!control) return;
      if (control.type === 'color') {
        restoreSelection();
        document.execCommand(control.dataset.command, false, control.value);
        saveSelection();
      } else if (control.dataset.command === 'fontName') {
        loadEditorFont(control.value);
        applyInlineStyle('font-family', control.value);
      } else if (control.dataset.command === 'fontSize') {
        applyInlineStyle('font-size', `${control.value}px`);
      }
    });
  }
  document.querySelectorAll('[data-tb]').forEach(toolbar => wireEditor(toolbar, toolbar.parentElement.querySelector('.body')));
  const maxImageSizeBytes = 5 * 1024 * 1024;
  document.querySelectorAll('[data-att]').forEach(attachment => {
    const editor = attachment.closest('.sec').querySelector('.rich-body');
    const inputId = `question-image-${Array.from(document.querySelectorAll('[data-att]')).indexOf(attachment)}`;
    attachment.innerHTML = `<h5><i class="bi bi-image-fill"></i>Attach Image <span>(Optional)</span></h5><div class="drop" role="group" aria-label="Image upload" tabindex="0"><i class="bi bi-cloud-arrow-up"></i>Drag &amp; drop an image here<br>or<br><button type="button" class="fbtn">Choose File</button><input id="${inputId}" type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden></div><small>Supported formats: JPG, PNG, GIF, WebP<br>(Max size: 5 MB)</small>`;
    const dropZone = attachment.querySelector('.drop');
    const fileInput = attachment.querySelector('input[type="file"]');
    let savedRange = null;
    function saveEditorRange() {
      const selection = window.getSelection();
      if (selection?.rangeCount && editor.contains(selection.getRangeAt(0).commonAncestorContainer)) {
        savedRange = selection.getRangeAt(0).cloneRange();
      }
    }
    function uploadImage(file) {
      if (!file) return;
      if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type) || file.size > maxImageSizeBytes) {
        showAdminToast('Choose a JPG, PNG, GIF, or WebP image no larger than 5 MB.');
        return;
      }
      const reader = new window.FileReader();
      reader.addEventListener('load', () => {
        if (typeof reader.result !== 'string') {
          showAdminToast('The selected image could not be read.');
          return;
        }
        editor.focus();
        const selection = window.getSelection();
        if (savedRange && selection) {
          selection.removeAllRanges();
          selection.addRange(savedRange);
        } else {
          const range = document.createRange();
          range.selectNodeContents(editor);
          range.collapse(false);
          selection?.removeAllRanges();
          selection?.addRange(range);
        }
        const alt = escapeHtml(file.name);
        document.execCommand('insertHTML', false, `<img src="${reader.result}" alt="${alt}" class="question-content-image" draggable="true" style="display:block;width:100%;max-width:100%;height:auto;margin:10px 0">`);
        saveEditorRange();
      });
      reader.addEventListener('error', () => showAdminToast('The selected image could not be read.'));
      reader.readAsDataURL(file);
    }
    attachment.querySelector('.fbtn').addEventListener('click', () => {
      saveEditorRange();
      fileInput.click();
    });
    dropZone.addEventListener('click', event => {
      if (event.target.closest('.fbtn')) return;
      saveEditorRange();
      fileInput.click();
    });
    fileInput.addEventListener('change', () => {
      uploadImage(fileInput.files?.[0]);
      fileInput.value = '';
    });
    dropZone.addEventListener('dragover', event => {
      event.preventDefault();
      dropZone.classList.add('is-dragging');
    });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('is-dragging'));
    dropZone.addEventListener('drop', event => {
      event.preventDefault();
      dropZone.classList.remove('is-dragging');
      uploadImage(event.dataTransfer.files?.[0]);
    });
    dropZone.addEventListener('keydown', event => {
      if (event.target !== dropZone || (event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault();
      saveEditorRange();
      fileInput.click();
    });
  });

  const options = ['', '', '', ''];
  let correctOption = null;
  const optionBox = document.getElementById('opts');
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]);
  }
  function drawOptions() {
    optionBox.innerHTML = options.map((option, index) => `<div class="op ${index === correctOption ? 'sel' : ''}" data-i="${index}"><label class="option-label"><input type="radio" name="correct-option" ${index === correctOption ? 'checked' : ''}> Option ${index + 1}</label><div class="option-editor"><textarea class="option-body" placeholder="Enter option ${index + 1} text...">${escapeHtml(option)}</textarea></div></div>`).join('');
    const answerText = correctOption === null ? '' : options[correctOption].trim();
    document.getElementById('ans').textContent = correctOption === null
      ? 'Not selected'
      : `Option ${correctOption + 1}${answerText ? ` (${answerText})` : ''}`;
  }
  optionBox.addEventListener('click', event => {
    const option = event.target.closest('.op');
    if (option && !event.target.closest('.option-editor')) {
      correctOption = Number(option.dataset.i);
      drawOptions();
    }
  });
  optionBox.addEventListener('input', event => {
    const editor = event.target.closest('.option-body');
    if (editor) options[Number(event.target.closest('.op').dataset.i)] = editor.value;
  });
  drawOptions();

  if (existingQuestion) {
    const questionEditor = document.querySelector('.edit-question-card .body');
    const copyParagraph = String(existingQuestion.questionHtml || '').match(/<p>\(Copy: ([\s\S]*)\)<\/p>$/);
    questionEditor.innerHTML = copyParagraph
      ? existingQuestion.questionHtml.replace(/<p>\(Copy: [\s\S]*\)<\/p>$/, '<span data-clone-key="' + copyParagraph[1] + '"></span>')
      : existingQuestion.questionHtml || '';
    if (!existingQuestion.questionHtml) {
      questionEditor.textContent = existingQuestion.displayText ||
        String(existingQuestion.text || '').replace(/\s+\(Copy: [\s\S]*\)$/, '');
    }
    document.querySelector('.edit-question-card .body.e').innerHTML = existingQuestion.explanationHtml || '';
    document.querySelectorAll('.rich-body img').forEach(image => {
      image.classList.add('question-content-image');
      image.setAttribute('draggable', 'true');
    });
    document.querySelectorAll('.rich-body').forEach(loadEditorFonts);
    (existingQuestion.options || []).forEach((option, index) => { options[index] = option; });
    correctOption = Number.isInteger(existingQuestion.answer) ? existingQuestion.answer : null;
    const status = document.getElementById('question-status');
    if (status && existingQuestion.status) status.value = existingQuestion.status;
    const difficulty = document.getElementById('difficulty');
    if (difficulty && existingQuestion.difficulty) difficulty.value = existingQuestion.difficulty;
    const tagsInput = document.getElementById('question-tags');
    if (tagsInput && Array.isArray(existingQuestion.tags)) tagsInput.value = existingQuestion.tags.join(', ');
    drawOptions();
  }

  function questionUniqueKey(question) {
    const text = String(question.text || '').trim();
    if (text && text.toLowerCase() !== 'image-based question') {
      return text.toLowerCase().replace(/\s+/g, ' ');
    }
    return String(question.questionHtml || '').replace(/\s+/g, '').trim();
  }

  function serializeEditorHtml(editor) {
    const copy = document.createElement('div');
    copy.innerHTML = editor?.innerHTML || '';
    copy.querySelectorAll('.editor-image-selected').forEach(image => image.classList.remove('editor-image-selected'));
    const sourceImages = editor?.querySelectorAll('img') || [];
    copy.querySelectorAll('img').forEach((image, index) => {
      const renderedWidth = Math.round(sourceImages[index]?.getBoundingClientRect().width || 0);
      if (renderedWidth > 0) image.setAttribute('data-display-width', String(renderedWidth));
    });
    const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    textNodes.forEach(node => {
      node.nodeValue = node.nodeValue.replace(/\u200b/g, '');
    });
    return copy.innerHTML.trim();
  }

  async function saveQuestion(status) {
    const currentSubject = subjectSelect.value;
    const currentTopic = topic || (hasQuestionContext ? '' : topicSelect.value || '');
    const currentProduct = productSelect.value;
    const questionEditor = document.querySelector('.edit-question-card .body');
    const questionHtml = serializeEditorHtml(questionEditor);
    const text = questionEditor?.textContent.replace(/\u200b/g, '').trim() || (questionHtml ? 'Image-based question' : '');
    const explanationHtml = serializeEditorHtml(document.querySelector('.edit-question-card .body.e'));
    const savedOptions = options.map(option => option.trim());
    const tagsInput = document.getElementById('question-tags');
    const tags = [];
    const seenTags = new Set();
    String(tagsInput?.value || '').split(',').forEach(value => {
      const tag = value.trim();
      const normalizedTag = tag.toLowerCase();
      if (tag && !seenTags.has(normalizedTag)) {
        tags.push(tag);
        seenTags.add(normalizedTag);
      }
    });
    if (
      !currentSubject ||
      !questionHtml ||
      !text ||
      (text === 'Image-based question' && !/<img\b/i.test(questionHtml))
    ) {
      showAdminToast('Enter the question text and select a subject before saving.');
      return;
    }
    if (savedOptions.length !== 4 || savedOptions.some(option => !option)) {
      showAdminToast('Enter text for all four answer options.');
      return;
    }
    if (!Number.isInteger(correctOption) || correctOption < 0 || correctOption >= savedOptions.length) {
      showAdminToast('Select the correct option before saving the question.');
      return;
    }
    if (currentSubject && questionHtml) {
      let questions;
      try {
        questions = JSON.parse(window.sessionStorage.getItem('fmge-question-bank-questions') || '[]');
      } catch (error) {
        console.error('Could not load saved questions before saving.', error);
        showAdminToast('Saved questions could not be loaded. The current question was not saved.');
        return;
      }
      if (!Array.isArray(questions)) {
        console.error('Saved Question Bank questions must be stored as an array.');
        showAdminToast('Saved questions could not be loaded. The current question was not saved.');
        return;
      }
      const questionId = existingQuestion?.id || (window.crypto && typeof window.crypto.randomUUID === 'function'
        ? window.crypto.randomUUID()
        : 'question-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
      const copySuffixMatch = String(existingQuestion?.text || '').match(/^(.*)( \(Copy: [\s\S]*\))$/);
      const copySuffix = copySuffixMatch ? copySuffixMatch[2] : '';
      let products;
      try {
        products = JSON.parse(window.sessionStorage.getItem('fmge-question-bank-products') || '[]');
      } catch (error) {
        console.error('Could not load products before saving the question.', error);
        showAdminToast('The selected product could not be verified. The question was not saved.');
        return;
      }
      if (!Array.isArray(products)) {
        showAdminToast('The selected product could not be verified. The question was not saved.');
        return;
      }
      const selectedProduct = products.find(item => item.name === currentProduct);
      productId = productId || selectedProduct?.id || '';
      if (!productId) {
        showAdminToast('Select a product before saving the question.');
        return;
      }
      const item = {
        id: questionId,
        product: currentProduct,
        productId,
        subject: currentSubject,
        topic: currentTopic,
        difficulty: document.getElementById('difficulty').value,
        status,
        tags,
        text: text + copySuffix,
        displayText: copySuffix ? text : existingQuestion?.displayText,
        questionHtml,
        explanationHtml,
        options: savedOptions,
        answer: correctOption,
      };
      const uniqueKey = questionUniqueKey(item);
      const duplicateQuestion = questions.find(question =>
        String(question.id) !== String(questionId) &&
        uniqueKey &&
        questionUniqueKey(question) === uniqueKey,
      );
      if (duplicateQuestion) {
        showAdminToast('A question with this text already exists in the Question Bank. Questions must be unique.');
        return;
      }
      if (isEditing) questions[Number(editIndex)] = Object.assign(questions[Number(editIndex)] || {}, item);
      else questions.push(item);
      try {
        const subjects = JSON.parse(window.sessionStorage.getItem('fmge-question-bank-subjects') || '[]');
        await saveAdminCatalog({ products, subjects, questions }, window);
      } catch (error) {
        console.error('Could not save the question to the shared Question Bank.', error);
        showAdminToast('The question was not saved to the shared database. ' + error.message);
        return;
      }
      try {
        window.sessionStorage.setItem('fmge-question-bank-questions', JSON.stringify(questions));
      } catch (error) {
        console.error('Could not save the question. Browser storage may be full.', error);
        showAdminToast('The question could not be saved. Remove an image or use smaller images, then try again.');
        return;
      }
      if (!isEditing) showAdminToast('Task Successfully Completed', 'success');
      try {
        const tests = JSON.parse(window.sessionStorage.getItem('fmge-question-bank-tests') || '[]');
        const subjects = JSON.parse(window.sessionStorage.getItem('fmge-question-bank-subjects') || '[]');
        if (!Array.isArray(tests) || !Array.isArray(subjects)) throw new TypeError('Question Bank tests and subjects must be arrays.');
        tests.forEach(test => {
          const testSubject = subjects.find(subjectItem => subjectItem.id === test.subjectId);
          if (!testSubject) return;
          const matchingQuestions = questions.filter(question =>
            question.productId === test.productId &&
            question.subject === testSubject.name &&
            (test.topic ? question.topic === test.topic : !question.topic)
          );
          let testQuestions = matchingQuestions;
          if (test.questionSelectionEnabled) {
            const selectedIds = new Set((Array.isArray(test.questionIds) ? test.questionIds : []).map(String));
            testQuestions = matchingQuestions.filter(question => selectedIds.has(String(question.id)));
          }
          test.totalQuestions = testQuestions.length;
          test.totalMarks = test.totalQuestions * (Number(test.marksPerQuestion) || 0);
        });
        window.sessionStorage.setItem('fmge-question-bank-tests', JSON.stringify(tests));
      } catch (error) {
        console.error('The question was saved, but test totals could not be updated.', error);
        showAdminToast('The question was saved, but test totals could not be updated. Review Question Bank test data.');
      }
    }
    const query = new URLSearchParams({ productId, product: currentProduct, subject: currentSubject });
    if (currentTopic) query.set('topic', currentTopic);
    navigate(`fmge-question-bank?${query.toString()}`);
  }
  document.getElementById('save-question-draft').onclick = () => saveQuestion('Draft');
  document.getElementById('publish-question').onclick = () => saveQuestion('Active');
}
