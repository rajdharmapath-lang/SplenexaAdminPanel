const supabase = require('./supabase');

function mapFile(row) {
  return {
    id: row.file_id,
    areaType: row.area_type,
    accessType: row.access_type || 'Paid',
    subject: row.subject,
    materialTitle: row.material_title,
    instructor: row.instructor,
    description: row.description,
    bucketName: row.bucket_name,
    objectPath: row.object_path,
    originalFileName: row.original_file_name,
    mimeType: row.mime_type,
    fileSize: Number(row.file_size),
    uploadStatus: row.upload_status,
    publishingStatus: row.publishing_status,
    scheduledAt: row.scheduled_at,
    allowDownload: row.allow_download,
    showInCurriculum: row.show_in_curriculum,
    featuredMaterial: row.featured_material,
    enableComments: row.enable_comments,
    createdBy: row.created_by,
    createdAt: row.created_at,
    uploadedAt: row.uploaded_at,
    updatedAt: row.updated_at,
  };
}

async function createFile(file) {
  const { data, error } = await supabase.getClient()
    .from('study_files')
    .insert({
      area_type: file.areaType,
      access_type: file.accessType,
      subject: file.subject,
      material_title: file.materialTitle,
      instructor: file.instructor,
      description: file.description,
      bucket_name: file.bucketName,
      object_path: file.objectPath,
      original_file_name: file.originalFileName,
      mime_type: file.mimeType,
      file_size: file.fileSize,
      publishing_status: file.publishingStatus,
      scheduled_at: file.scheduledAt,
      allow_download: file.allowDownload,
      show_in_curriculum: file.showInCurriculum,
      featured_material: file.featuredMaterial,
      enable_comments: file.enableComments,
      created_by: file.createdBy,
    })
    .select('*')
    .single();
  if (error) throw error;
  return mapFile(data);
}

async function getAdminFiles() {
  const { data, error } = await supabase.getClient()
    .from('study_files')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(mapFile);
}

async function getFileById(fileId) {
  const { data, error } = await supabase.getClient()
    .from('study_files')
    .select('*')
    .eq('file_id', fileId)
    .maybeSingle();
  if (error) throw error;
  return data ? mapFile(data) : null;
}

async function getFileByBucketPath(bucketName, objectPath) {
  const { data, error } = await supabase.getClient()
    .from('study_files')
    .select('file_id')
    .eq('bucket_name', bucketName)
    .eq('object_path', objectPath)
    .maybeSingle();
  if (error) throw error;
  return data?.file_id || null;
}

async function getPendingFileByObjectPath(objectPath, adminId) {
  const { data, error } = await supabase.getClient()
    .from('study_files')
    .select('*')
    .eq('object_path', objectPath)
    .eq('created_by', adminId)
    .eq('upload_status', 'pending')
    .maybeSingle();
  if (error) throw error;
  return data ? mapFile(data) : null;
}

async function markFileUploaded(fileId, adminId) {
  const { data, error } = await supabase.getClient()
    .from('study_files')
    .update({ upload_status: 'uploaded', uploaded_at: new Date().toISOString() })
    .eq('file_id', fileId)
    .eq('created_by', adminId)
    .eq('upload_status', 'pending')
    .select('*')
    .maybeSingle();
  if (error) throw error;
  return data ? mapFile(data) : null;
}

async function updateFileDetails(fileId, file, uploadComplete = false) {
  const updatedAt = new Date().toISOString();
  const updates = {
    area_type: file.areaType,
    access_type: file.accessType,
    subject: file.subject,
    material_title: file.materialTitle,
    instructor: file.instructor,
    description: file.description,
    bucket_name: file.bucketName,
    object_path: file.objectPath,
    original_file_name: file.originalFileName,
    mime_type: file.mimeType,
    file_size: file.fileSize,
    publishing_status: file.publishingStatus,
    scheduled_at: file.scheduledAt,
    allow_download: file.allowDownload,
    show_in_curriculum: file.showInCurriculum,
    featured_material: file.featuredMaterial,
    enable_comments: file.enableComments,
    updated_at: updatedAt,
  };
  if (uploadComplete) {
    updates.upload_status = 'uploaded';
    updates.uploaded_at = updatedAt;
  }
  const { data, error } = await supabase.getClient()
    .from('study_files')
    .update(updates)
    .eq('file_id', fileId)
    .select('*')
    .maybeSingle();
  if (error) throw error;
  return data ? mapFile(data) : null;
}

async function deleteFile(fileId) {
  const { error } = await supabase.getClient()
    .from('study_files')
    .delete()
    .eq('file_id', fileId);
  if (error) throw error;
}

async function deletePendingFile(fileId, adminId) {
  const { error } = await supabase.getClient()
    .from('study_files')
    .delete()
    .eq('file_id', fileId)
    .eq('created_by', adminId)
    .eq('upload_status', 'pending');
  if (error) throw error;
}

async function getAppFiles(areaType) {
  const { data, error } = await supabase.getClient()
    .from('study_files')
    .select('*')
    .eq('area_type', areaType)
    .eq('upload_status', 'uploaded')
    .eq('show_in_curriculum', true)
    .order('subject', { ascending: true })
    .order('material_title', { ascending: true });
  if (error) throw error;
  const now = Date.now();
  return (data || [])
    .filter((row) =>
      row.publishing_status === 'Published' ||
      (row.publishing_status === 'Scheduled' && Date.parse(row.scheduled_at) <= now),
    )
    .map(mapFile);
}

async function getHighlights(fileId, userId) {
  const { data, error } = await supabase.getClient()
    .from('study_file_highlights')
    .select('highlight_id, page_number, selected_text, rectangles, created_at')
    .eq('file_id', fileId)
    .eq('user_id', userId)
    .order('page_number', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data || []).map((row) => ({
    id: row.highlight_id,
    pageNumber: row.page_number,
    selectedText: row.selected_text,
    rectangles: row.rectangles,
    createdAt: row.created_at,
  }));
}

async function createHighlight(fileId, userId, highlight) {
  const { data, error } = await supabase.getClient()
    .from('study_file_highlights')
    .insert({
      file_id: fileId,
      user_id: userId,
      page_number: highlight.pageNumber,
      selected_text: highlight.selectedText,
      rectangles: highlight.rectangles,
    })
    .select('highlight_id, page_number, selected_text, rectangles, created_at')
    .single();
  if (error) throw error;
  return {
    id: data.highlight_id,
    pageNumber: data.page_number,
    selectedText: data.selected_text,
    rectangles: data.rectangles,
    createdAt: data.created_at,
  };
}

async function deleteHighlight(fileId, highlightId, userId) {
  const { data, error } = await supabase.getClient()
    .from('study_file_highlights')
    .delete()
    .eq('file_id', fileId)
    .eq('highlight_id', highlightId)
    .eq('user_id', userId)
    .select('highlight_id')
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

module.exports = {
  mapFile,
  createFile,
  getAdminFiles,
  getFileById,
  getFileByBucketPath,
  getPendingFileByObjectPath,
  markFileUploaded,
  updateFileDetails,
  deleteFile,
  deletePendingFile,
  getAppFiles,
  getHighlights,
  createHighlight,
  deleteHighlight,
};
