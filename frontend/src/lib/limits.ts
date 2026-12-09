/**
 * Largest file the interface lets you upload (bytes), and its label for the users.
 *
 * Keep it in line with the limits of the servers in front of the backend, which refuse anything bigger with a
 * 413: `REFEX_MAX_UPLOAD` in the frontend container (nginx), `client_max_body_size` of the host reverse proxy, and
 * `max_file_mb` in the settings of the backend. Dropzone rejects a bigger file in the browser, before any request.
 */
export const UPLOAD_MAX_BYTES = 10 * 1024 ** 3;
export const UPLOAD_MAX_LABEL = '10 GB';
