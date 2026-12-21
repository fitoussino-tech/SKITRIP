// Supabase connection.
// Leave the two values empty to run the offline DEMO (everything stays in the browser).
// Fill them (Project URL + publishable key) to share the game between all phones.
// See docs/SUPABASE_SETUP.md.
window.CONFIG = {
  SUPABASE_URL: 'https://lgjpllohlhxqmfemjibi.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_KcNgbeAHrResAZca-PjwgQ_fXvse4Xq',  // publishable key: meant to be public, the database rules do the protecting
  // The one organiser profile behind the back office: organisers only type its password.
  // Password-reset emails go to this inbox.
  ORGANISER_EMAIL: 'fitoussi.no@gmail.com'
};
