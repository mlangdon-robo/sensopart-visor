/* eslint-disable no-console */
/* eslint-disable no-undef */
/* eslint-disable @typescript-eslint/no-var-requires */

// Packaging follows the working Dr.DART SDK 5 module webpack
// in DARTIDE_TutorialTest. Output stays in this package's output folder.

const path = require('path');
const https = require('https');
const fs = require('fs-extra');
const AdmZip = require('adm-zip');
const { EsbuildPlugin } = require('esbuild-loader');
const webpack = require('webpack');
const WebpackObfuscator = require('webpack-obfuscator');

const REACT_PATH = require.resolve('react');
const REACT_DOM_PATH = require.resolve('react-dom');
let JSX_RUNTIME_PATH;
try {
  JSX_RUNTIME_PATH = require.resolve('react/jsx-runtime');
} catch (e) {
  JSX_RUNTIME_PATH = require.resolve('react/jsx-runtime.js');
}

const rootManifestFileName = 'manifest.json';
const rootManifest = require(`../${rootManifestFileName}`);
const packageName = rootManifest.packageName;
const packageVersion = rootManifest.version;
let dmFileName = `${packageName}.dm`;
if (packageVersion) dmFileName = `${packageName}_${packageVersion}.dm`;
const assetDir = 'assets';
const drscModulePkgFileName = rootManifest.drscModulePackageFile;
const drcfModulePkgFileName = rootManifest.drcfModulePackageFile;
const manifestFileName = 'manifest.json';
const manifest = require(`./${manifestFileName}`);
const rootDir = path.join(__dirname, '../');
const buildDir = path.join(__dirname, 'build');
const buildPkgDir = path.join(buildDir, packageName);
const outputDir = path.join(__dirname, 'output');
const outputPkgDir = path.join(outputDir, packageName);

function move(fileName, fromDir, toDir) {
  if (
    fileName &&
    fileName.trim().length > 0 &&
    fs.existsSync(path.join(fromDir, fileName))
  ) {
    fs.moveSync(path.join(fromDir, fileName), path.join(toDir, fileName), { overwrite: true });
  }
}
function copy(fileName, fromDir, toDir) {
  if (
    fileName &&
    fileName.trim().length > 0 &&
    fs.existsSync(path.join(fromDir, fileName))
  ) {
    fs.copySync(path.join(fromDir, fileName), path.join(toDir, fileName));
  }
}
function copyToDirPath(fileName, fromDir, toDirPath) {
  if (
    fileName &&
    fileName.trim().length > 0 &&
    fs.existsSync(path.join(fromDir, fileName))
  ) {
    fs.copySync(path.join(fromDir, fileName), toDirPath);
  }
}
function remove(fileName, fromDir) {
  if (
    fileName &&
    fileName.trim().length > 0 &&
    fs.existsSync(path.join(fromDir, fileName))
  ) {
    fs.removeSync(path.join(fromDir, fileName));
  }
}
function copyScreenIcons() {
  for (let i = 0, { length } = manifest.screens; i < length; i++) {
    const screen = manifest.screens[i];
    if (screen.icon) {
      copyToDirPath(
        screen.icon,
        __dirname,
        path.join(buildPkgDir, 'assets', screen.icon),
      );
    }
  }
}

// The pendant rejects a module that has no .certificate ("Forgery has been
// detected"). DART IDE obtains that file from Doosan's module signing service.
const SIGN_DM_URL = new URL('https://store-encrypted-server.drdart.io/api/v1/sercurity/sign-dm-file');

function signModulePackage(dmPath) {
  const boundary = `----sensopart${Date.now()}`;
  const filename = path.basename(dmPath);
  const file = fs.readFileSync(dmPath);
  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="packageName"\r\n\r\n${packageName}\r\n` +
      `--${boundary}\r\nContent-Disposition: form-data; name="eventName"\r\n\r\nDART_PLATFORM_REQUEST_SIGN_FILE\r\n` +
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: application/octet-stream\r\n\r\n`,
    ),
    file,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: SIGN_DM_URL.hostname,
        path: SIGN_DM_URL.pathname,
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': body.length,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const signed = Buffer.concat(chunks);
          if (res.statusCode !== 200 && res.statusCode !== 201) {
            reject(new Error(`Module signing failed (${res.statusCode}): ${signed.slice(0, 300).toString()}`));
            return;
          }
          if (signed.length < 4 || signed[0] !== 0x50 || signed[1] !== 0x4b) {
            reject(new Error('Module signing did not return a package'));
            return;
          }
          fs.writeFileSync(dmPath, signed);
          console.log(`Signed ${dmPath} (${signed.length} bytes).`);
          resolve();
        });
      },
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

class PackagingModulePackage {
  async packDrscModulePackage() {
    copyScreenIcons();
    copyToDirPath('src/assets', __dirname, path.join(buildPkgDir, 'assets'));
    copyToDirPath('src/drl', __dirname, path.join(buildPkgDir, 'drl'));
    copyToDirPath('src/assets/uc', __dirname, path.join(buildPkgDir, 'assets/uc'));
    copyToDirPath('src/assets/raws', __dirname, path.join(buildPkgDir, 'assets/raws'));
    copy(manifestFileName, __dirname, buildPkgDir);

    const zip = new AdmZip();
    zip.addLocalFolder(buildPkgDir);
    const dstName = path.join(buildDir, drscModulePkgFileName);
    await zip.writeZipPromise(dstName);
    console.log(`Successfully compress ${buildPkgDir} to ${dstName}.`);
  }

  async packTotalModulePackage() {
    copy(assetDir, rootDir, outputPkgDir);
    copy(rootManifestFileName, rootDir, outputPkgDir);
    copy(drscModulePkgFileName, buildDir, outputPkgDir);
    copy(drcfModulePkgFileName, rootDir, outputPkgDir);

    const zip = new AdmZip();
    zip.addLocalFolder(outputPkgDir);
    const dstName = path.join(outputDir, dmFileName);
    await zip.writeZipPromise(dstName);
    remove(packageName, outputDir);
    console.log(`Successfully compress ${outputPkgDir} to ${dstName}.`);
    await signModulePackage(dstName);
  }

  apply(compiler) {
    compiler.hooks.beforeCompile.tap('PackagingModulePackage', () => {
      remove(packageName, buildDir);
      remove(packageName, outputDir);
      remove(dmFileName, outputDir);
    });
    compiler.hooks.afterEmit.tapPromise('PackagingModulePackage', async (compilation) => {
      if (compilation.errors && compilation.errors.length) {
        return;
      }
      await this.packDrscModulePackage();
      await this.packTotalModulePackage();
    });
  }
}

module.exports = (env, argv) => {
  const isDev = argv.mode === 'development';
  console.log(`[Build Mode] ${isDev ? 'DEVELOPMENT (Fast)' : 'PRODUCTION (Secure)'}`);

  return {
    entry: {
      bundle: './src/index.tsx',
    },
    output: {
      path: buildPkgDir,
      filename: manifest.main,
      publicPath: 'auto',
    },
    devtool: isDev ? 'cheap-module-source-map' : false,
    resolve: {
      alias: {
        '@assets': path.resolve(__dirname, 'src/assets'),
        '@styles': path.resolve(__dirname, 'src/assets/styles'),
        '@langs': path.resolve(__dirname, 'src/assets/langs'),
        react: REACT_PATH,
        'react-dom': REACT_DOM_PATH,
      },
      extensions: [
        '.js',
        '.jsx',
        '.ts',
        '.tsx',
        '.mjs',
        '.mjsx',
        '.css',
        '.scss',
        '.sass',
        '.svg',
        '.json',
      ],
    },
    plugins: [
      new PackagingModulePackage(),
      new webpack.ProvidePlugin({ React: 'react' }),
      new webpack.NormalModuleReplacementPlugin(/^react\/jsx-runtime(\.js)?$/, (resource) => {
        resource.request = JSX_RUNTIME_PATH;
      }),
      isDev ? null : new WebpackObfuscator({ rotateStringArray: true }),
    ].filter(Boolean),
    optimization: {
      minimizer: [
        new EsbuildPlugin({
          target: 'es2015',
        }),
      ],
    },
    module: {
      rules: [
        {
          test: /.*/,
          resolve: { fullySpecified: false },
        },
        {
          test: /\.[t]sx?$/,
          loader: require.resolve('esbuild-loader'),
          options: {
            target: 'es2015',
            jsx: 'automatic',
            tsconfig: path.resolve(__dirname, './tsconfig.json'),
          },
        },
        {
          test: /\.drl$/,
          type: 'asset/source',
        },
        {
          test: /\.(c|sc|sa)ss$/,
          oneOf: [
            {
              exclude: [/node_modules/, /\.yarn/],
              use: [
                {
                  loader: require.resolve('style-loader'),
                  options: { attributes: { id: `module_${packageName}` } },
                },
                {
                  loader: require.resolve('css-loader'),
                  options: {
                    esModule: false,
                    modules: {
                      localIdentHashSalt: `module_${packageName}`,
                      localIdentName: '[hash:base64]',
                    },
                  },
                },
                require.resolve('sass-loader'),
              ],
            },
            {
              use: [
                {
                  loader: require.resolve('style-loader'),
                  options: { attributes: { id: `module_${packageName}` } },
                },
                {
                  loader: require.resolve('css-loader'),
                  options: {
                    esModule: false,
                    modules: false,
                  },
                },
                require.resolve('sass-loader'),
              ],
            },
          ],
        },
        { test: /\.svg$/, use: [require.resolve('@svgr/webpack')] },
        {
          test: /\.json$/,
          use: [require.resolve('json-loader')],
          type: 'javascript/auto',
        },
        {
          test: /\.*$/i,
          type: 'asset/resource',
          exclude: /\.((m?jsx?)|(tsx?)|(c|sc|sa)ss|(svg)|(json)|(drl))$/,
          generator: { filename: 'assets/[path][name][ext]' },
        },
      ],
    },
  };
};
