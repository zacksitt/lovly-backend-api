module.exports = {
  apps: [
    {
      name: 'dating-backend-api',
      cwd: __dirname,
      script: 'dist/src/main.js',
      interpreter: 'node',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'development',
        PORT: 1500,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 1500,
      },
      out_file: `${__dirname}/logs/dating-backend-api-out.log`,
      error_file: `${__dirname}/logs/dating-backend-api-error.log`,
      merge_logs: true,
      time: true,
    },
  ],
};
