const ROOT = 'D:/ARMADA_SYSTEM/ArthaCMS';

module.exports = {
  apps: [
    {
      name: 'artha-cms',
      cwd: `${ROOT}/current`,
      script: 'dist/main.js',
      interpreter: `${ROOT}/runtime/node-v26.14.0/node.exe`,
      exec_mode: 'fork',
      instances: 1,
      watch: false,
      autorestart: true,
      max_restarts: 10,
      restart_delay: 3000,
      kill_timeout: 10000,
      out_file: `${ROOT}/logs/artha-cms-out.log`,
      error_file: `${ROOT}/logs/artha-cms-error.log`,
      time: true,
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
