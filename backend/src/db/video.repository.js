const supabase = require('./supabase');

function mapVideo(row) {
  return {
    id: row.video_id,
    subject: row.subject,
    accessType: row.access_type || 'Paid',
    videoTitle: row.video_title,
    instructor: row.instructor,
    description: row.description,
    bucketName: row.bucket_name,
    videoObjectPath: row.video_object_path,
    originalVideoFileName: row.original_video_file_name,
    videoMimeType: row.video_mime_type,
    videoFileSize: Number(row.video_file_size),
    thumbnailObjectPath: row.thumbnail_object_path,
    originalThumbnailFileName: row.original_thumbnail_file_name,
    thumbnailMimeType: row.thumbnail_mime_type,
    thumbnailFileSize: Number(row.thumbnail_file_size),
    durationSeconds: row.duration_seconds == null ? null : Number(row.duration_seconds),
    uploadStatus: row.upload_status,
    publishingStatus: row.publishing_status,
    scheduledAt: row.scheduled_at,
    allowDownload: row.allow_download,
    showInCurriculum: row.show_in_curriculum,
    featuredVideo: row.featured_video,
    enableComments: row.enable_comments,
    createdBy: row.created_by,
    createdAt: row.created_at,
    uploadedAt: row.uploaded_at,
    updatedAt: row.updated_at,
  };
}

async function createVideo(video) {
  const { data, error } = await supabase.getClient()
    .from('study_videos')
    .insert({
      subject: video.subject,
      access_type: video.accessType,
      video_title: video.videoTitle,
      instructor: video.instructor,
      description: video.description,
      bucket_name: video.bucketName,
      video_object_path: video.videoObjectPath,
      original_video_file_name: video.originalVideoFileName,
      video_mime_type: video.videoMimeType,
      video_file_size: video.videoFileSize,
      thumbnail_object_path: video.thumbnailObjectPath,
      original_thumbnail_file_name: video.originalThumbnailFileName,
      thumbnail_mime_type: video.thumbnailMimeType,
      thumbnail_file_size: video.thumbnailFileSize,
      duration_seconds: video.durationSeconds,
      publishing_status: video.publishingStatus,
      scheduled_at: video.scheduledAt,
      allow_download: video.allowDownload,
      show_in_curriculum: video.showInCurriculum,
      featured_video: video.featuredVideo,
      enable_comments: video.enableComments,
      created_by: video.createdBy,
    })
    .select('*')
    .single();
  if (error) throw error;
  return mapVideo(data);
}

async function getAdminVideos() {
  const { data, error } = await supabase.getClient()
    .from('study_videos')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(mapVideo);
}

async function getVideoById(videoId) {
  const { data, error } = await supabase.getClient()
    .from('study_videos')
    .select('*')
    .eq('video_id', videoId)
    .maybeSingle();
  if (error) throw error;
  return data ? mapVideo(data) : null;
}

async function updateVideoMetadata(videoId, metadata) {
  const { data, error } = await supabase.getClient()
    .from('study_videos')
    .update({
      subject: metadata.subject,
      access_type: metadata.accessType,
      video_title: metadata.videoTitle,
      instructor: metadata.instructor,
      description: metadata.description,
      duration_seconds: metadata.durationSeconds,
      publishing_status: metadata.publishingStatus,
      scheduled_at: metadata.scheduledAt,
      allow_download: metadata.allowDownload,
      show_in_curriculum: metadata.showInCurriculum,
      featured_video: metadata.featuredVideo,
      enable_comments: metadata.enableComments,
      updated_at: new Date().toISOString(),
    })
    .eq('video_id', videoId)
    .select('*')
    .maybeSingle();
  if (error) throw error;
  return data ? mapVideo(data) : null;
}

async function deleteVideo(videoId) {
  const { data, error } = await supabase.getClient()
    .from('study_videos')
    .delete()
    .eq('video_id', videoId)
    .select('video_id')
    .maybeSingle();
  if (error) throw error;
  return data ? data.video_id : null;
}

async function getPendingVideoByPath(videoObjectPath, adminId) {
  const { data, error } = await supabase.getClient()
    .from('study_videos')
    .select('*')
    .eq('video_object_path', videoObjectPath)
    .eq('created_by', adminId)
    .eq('upload_status', 'pending')
    .maybeSingle();
  if (error) throw error;
  return data ? mapVideo(data) : null;
}

async function markVideoUploaded(videoId, adminId) {
  const uploadedAt = new Date().toISOString();
  const { data, error } = await supabase.getClient()
    .from('study_videos')
    .update({
      upload_status: 'uploaded',
      uploaded_at: uploadedAt,
      updated_at: uploadedAt,
    })
    .eq('video_id', videoId)
    .eq('created_by', adminId)
    .eq('upload_status', 'pending')
    .select('*')
    .maybeSingle();
  if (error) throw error;
  return data ? mapVideo(data) : null;
}

async function deletePendingVideo(videoId, adminId) {
  const { error } = await supabase.getClient()
    .from('study_videos')
    .delete()
    .eq('video_id', videoId)
    .eq('created_by', adminId)
    .eq('upload_status', 'pending');
  if (error) throw error;
}

async function getAppVideos() {
  const { data, error } = await supabase.getClient()
    .from('study_videos')
    .select('*')
    .eq('upload_status', 'uploaded')
    .eq('show_in_curriculum', true)
    .order('subject', { ascending: true })
    .order('video_title', { ascending: true });
  if (error) throw error;
  const now = Date.now();
  return (data || [])
    .filter((row) =>
      row.publishing_status === 'Published' ||
      (row.publishing_status === 'Scheduled' && Date.parse(row.scheduled_at) <= now),
    )
    .map(mapVideo);
}

module.exports = {
  mapVideo,
  createVideo,
  getAdminVideos,
  getVideoById,
  updateVideoMetadata,
  deleteVideo,
  getPendingVideoByPath,
  markVideoUploaded,
  deletePendingVideo,
  getAppVideos,
};
