// The desktop app's AppImage and Flatpak bundle, from X-App's preset.

import { electron_builder_config } from '@x-tech-laboratories/x-app/config/electron_builder'

export default electron_builder_config({
  id: 'x-books',
  name: 'X-Books',
  app_id: 'com.xtechlaboratories.xbooks',
  comment: 'Books to read, with reads, a journal, series and goals',
  categories: ['Utility']
})
