// Thêm ngôn ngữ: chép khối en, dịch, rồi thêm vào messages và languages. TypeScript báo nếu thiếu câu nào.

const en = {
  title: 'Combine and crop images',
  tagline: 'Images are processed on your device and never uploaded.',
  dropTip: 'You can also drop images here or paste with Ctrl+V.',
  dropHere: 'Drop images to add them',
  addImages: 'Add images',
  takePhoto: 'Take photo',
  sortByName: 'Sort by name',
  clearAll: 'Remove all images',
  language: 'Language',
  reading: (done: number, total: number) => 'Reading images ' + done + '/' + total + '…',

  imageName: 'Image',
  pastedName: 'Pasted image',
  notImage: 'That file is not an image',
  unreadable: (names: string) => 'This browser can’t read: ' + names,
  saveFailed: 'Couldn’t save your work. Closing this tab will lose the image list',
  sortedAsc: 'Sorted A → Z',
  sortedDesc: 'Sorted Z → A',
  removed: (name: string) => 'Removed ' + name,
  removedCount: (n: number) => 'Removed ' + n + (n === 1 ? ' image' : ' images'),
  undo: 'Undo',
  newVersion: 'New version available',
  update: 'Update',

  reorderItem: (name: string) => 'Reorder ' + name + ', use the up and down keys',
  cropItem: (name: string) => 'Crop ' + name,
  rotateItem: (name: string) => 'Rotate ' + name,
  removeItem: (name: string) => 'Remove ' + name,
  remove: 'Remove',

  preview: 'Preview',
  showAll: 'Show all',
  enlarge: 'Enlarge',

  direction: 'Direction',
  vertical: 'Vertical',
  horizontal: 'Horizontal',
  fit: 'Image sizing',
  fitWidest: 'Match widest',
  fitTallest: 'Match tallest',
  fitNarrowest: 'Match narrowest',
  fitShortest: 'Match shortest',
  fitNone: 'Original sizes',
  gap: 'Gap',
  background: 'Background color',
  bgWhite: 'White background',
  bgBlack: 'Black background',
  bgTransparent: 'Transparent background',
  bgCustom: 'Choose another background color',

  cantOpen: 'Couldn’t open this image',
  discard: 'Discard changes and go back',
  nothingLeft: 'Nothing left',
  reset: 'Reset',
  done: 'Done',
  opening: 'Opening image…',
  zoomOut: 'Zoom out',
  zoomIn: 'Zoom in',
  zoomFit: 'Fit to screen',
  result: 'Result',
  ratio: 'Aspect ratio',
  free: 'Free',
  left: 'Left',
  top: 'Top',
  width: 'Width',
  height: 'Height',
  addRow: 'Cut row',
  addColumn: 'Cut column',
  deleteCut: 'Delete',
  from: 'From',
  to: 'To',
  cutHint: 'Add a strip to cut out the middle of the image. The remaining parts are joined together.',
  tools: 'Tools',
  crop: 'Crop',
  cutOut: 'Cut out',
  rotate: 'Rotate 90°',
  flipH: 'Flip horizontally',
  flipV: 'Flip vertically',

  export: 'Export',
  close: 'Close',
  format: 'Format',
  quality: 'Quality',
  size: 'Size',
  jpgNote: 'JPG has no transparency, so empty areas will be white.',
  tooLargeWebp: 'Too large for WebP at full size',
  tooLargeDevice: 'Too large for this device at full size',
  shrink: 'Shrink to fit one file',
  split: (n: number) => 'Keep full detail, split into ' + n + ' files',
  fileCount: (n: number) => n + ' files',
  creating: 'Creating image…',
  createFailed: 'Couldn’t create the image. Try a smaller size.',
  share: 'Share',
  shareFailed: 'Couldn’t share. Try Download instead.',
  download: 'Download',
}

export type Messages = typeof en

const vi: Messages = {
  title: 'Ghép và cắt ảnh',
  tagline: 'Ảnh được xử lý ngay trên máy của bạn, không gửi lên mạng.',
  dropTip: 'Có thể kéo thả ảnh vào đây hoặc dán bằng Ctrl+V.',
  dropHere: 'Thả ảnh để thêm',
  addImages: 'Thêm ảnh',
  takePhoto: 'Chụp ảnh',
  sortByName: 'Sắp xếp theo tên',
  clearAll: 'Xoá hết ảnh',
  language: 'Ngôn ngữ',
  reading: (done, total) => 'Đang đọc ảnh ' + done + '/' + total + '…',

  imageName: 'Ảnh',
  pastedName: 'Ảnh dán',
  notImage: 'Tệp vừa chọn không phải là ảnh',
  unreadable: (names) => 'Trình duyệt không đọc được: ' + names,
  saveFailed: 'Không lưu tạm được, đóng tab sẽ mất danh sách ảnh',
  sortedAsc: 'Đã xếp A → Z',
  sortedDesc: 'Đã xếp Z → A',
  removed: (name) => 'Đã xoá ' + name,
  removedCount: (n) => 'Đã xoá ' + n + ' ảnh',
  undo: 'Hoàn tác',
  newVersion: 'Có bản mới',
  update: 'Cập nhật',

  reorderItem: (name) => 'Đổi vị trí ' + name + ', dùng phím lên xuống',
  cropItem: (name) => 'Cắt ' + name,
  rotateItem: (name) => 'Xoay ' + name,
  removeItem: (name) => 'Xoá ' + name,
  remove: 'Xoá',

  preview: 'Xem trước',
  showAll: 'Xem cả ảnh',
  enlarge: 'Phóng to',

  direction: 'Hướng ghép',
  vertical: 'Dọc',
  horizontal: 'Ngang',
  fit: 'Căn cỡ ảnh',
  fitWidest: 'Bằng ảnh rộng nhất',
  fitTallest: 'Bằng ảnh cao nhất',
  fitNarrowest: 'Bằng ảnh hẹp nhất',
  fitShortest: 'Bằng ảnh thấp nhất',
  fitNone: 'Giữ cỡ gốc',
  gap: 'Cách',
  background: 'Màu nền',
  bgWhite: 'Nền trắng',
  bgBlack: 'Nền đen',
  bgTransparent: 'Nền trong suốt',
  bgCustom: 'Chọn màu nền khác',

  cantOpen: 'Không mở được ảnh này',
  discard: 'Bỏ thay đổi, quay lại',
  nothingLeft: 'Đã bỏ hết ảnh',
  reset: 'Đặt lại',
  done: 'Xong',
  opening: 'Đang mở ảnh…',
  zoomOut: 'Thu nhỏ',
  zoomIn: 'Phóng to',
  zoomFit: 'Vừa khung',
  result: 'Kết quả',
  ratio: 'Tỉ lệ khung',
  free: 'Tự do',
  left: 'Trái',
  top: 'Trên',
  width: 'Rộng',
  height: 'Cao',
  addRow: 'Dải ngang',
  addColumn: 'Dải dọc',
  deleteCut: 'Xoá dải',
  from: 'Từ',
  to: 'Đến',
  cutHint: 'Thêm một dải để bỏ phần giữa ảnh, hai phần còn lại sẽ tự nối liền.',
  tools: 'Công cụ',
  crop: 'Cắt khung',
  cutOut: 'Bỏ dải',
  rotate: 'Xoay 90°',
  flipH: 'Lật ngang',
  flipV: 'Lật dọc',

  export: 'Xuất ảnh',
  close: 'Đóng',
  format: 'Định dạng',
  quality: 'Chất lượng',
  size: 'Kích thước',
  jpgNote: 'JPG không có nền trong suốt, phần trống sẽ thành màu trắng.',
  tooLargeWebp: 'Ảnh quá lớn để xuất nguyên cỡ ở định dạng WebP',
  tooLargeDevice: 'Ảnh quá lớn để xuất nguyên cỡ trên máy này',
  shrink: 'Thu nhỏ cho vừa một file',
  split: (n) => 'Giữ nét, tách thành ' + n + ' file',
  fileCount: (n) => n + ' file',
  creating: 'Đang tạo ảnh…',
  createFailed: 'Không tạo được ảnh. Thử giảm kích thước xuống.',
  share: 'Chia sẻ',
  shareFailed: 'Không chia sẻ được. Bạn thử Tải về nhé.',
  download: 'Tải về',
}

const messages = { en, vi }
export type Lang = keyof typeof messages

export const languages: { code: Lang; name: string }[] = [
  { code: 'en', name: 'English' },
  { code: 'vi', name: 'Tiếng Việt' },
]

const KEY = 'cl-image-lang'
const saved = localStorage.getItem(KEY)

class I18n {
  lang = $state<Lang>(languages.find((l) => l.code === saved)?.code ?? 'en')
  t: Messages = $derived(messages[this.lang])

  /** Gọi trong $effect: nhớ lựa chọn và cập nhật tiêu đề trang. */
  apply() {
    localStorage.setItem(KEY, this.lang)
    document.documentElement.lang = this.lang
    document.title = 'CL Image Editor – ' + this.t.title
  }
}

export const i18n = new I18n()
