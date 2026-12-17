const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const package = require('../../package.json');
const NEU_ROOT = path.join(__dirname, '../../');
const Configstore = require('configstore');
const config = new Configstore(package.name);
const utils = require('../utils');

const VALID_NPM_PACKAGE_REGEX =
  /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*(?:@[A-Za-z0-9._-]+)?$/;

const validatePluginName = (pluginName) => {
  if (typeof pluginName !== 'string' || !VALID_NPM_PACKAGE_REGEX.test(pluginName)) {
    throw new Error(`Invalid plugin name: ${pluginName}`);
  }
  return pluginName;
};

const resolveNpmCommand = (args) => {
  const candidates = [
    process.env.npm_execpath,
    path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    path.join(path.dirname(process.execPath), '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
  ];
  const npmCli = candidates.find(
    (candidate) => candidate && candidate.endsWith('.js') && fs.existsSync(candidate)
  );
  if (npmCli) {
    return { command: process.execPath, commandArgs: [npmCli, ...args] };
  }
  if (process.platform !== 'win32') {
    return { command: 'npm', commandArgs: args };
  }
  throw new Error('Unable to locate npm-cli.js for safe execution without a shell.');
};

const runNpm = (args, cwd) => {
  return new Promise((resolve, reject) => {
    let command;
    let commandArgs;
    try {
      ({ command, commandArgs } = resolveNpmCommand(args));
    } catch (err) {
      return reject(err.message);
    }
    execFile(command, commandArgs, { cwd, shell: false }, (err, stdout, stderr) => {
      if (err) {
        return reject(stderr || err.message);
      }
      resolve(stdout);
    });
  });
};

module.exports.registerPlugins = async (program, modules) => {
    if(!config.has('plugins'))
        return;
    for(let pluginName of config.get('plugins')) {
        try {
            let plugin = require(pluginName);
            if(plugin.register && plugin.command)
                plugin.register(program.command(plugin.command), modules);
            else
                utils.error(`Plugin ${pluginName} should export command and register properties.`);
        }
        catch(e) {
            utils.error(`Unable to load ${pluginName} plugin.`);
            try {
                utils.log(`Attempting to install ${pluginName}`);
                await add(pluginName);
            }
            catch(e) {
                utils.error(e);
            }
        }
    }
}

let add = (pluginName) => {
    return new Promise((resolve, reject) => {
        try {
            validatePluginName(pluginName);
        }
        catch (err) {
            return reject(err.message);
        }
        let plugins = [];
        if(config.has('plugins'))
            plugins = config.get('plugins');
        if(!isPluginInstalled(pluginName)) {
            runNpm(['install', pluginName], NEU_ROOT)
                .then(() => {
                    if(!plugins.includes(pluginName)) {
                        plugins.push(pluginName);
                        config.set('plugins', plugins);
                    }
                    resolve();
                })
                .catch(reject);
        }
        else {
            reject(`${pluginName} is already installed!`);
        }
    });
};

let isPluginInstalled = (pluginName) => {
    try {
        require.resolve(pluginName);
        return true;
    }
    catch (e) {
        return false;
    }
}

module.exports.addTest = async (pluginPath) => {
  let statsObj;
  try {
    statsObj = fs.statSync(pluginPath);
  } catch (e) {
    utils.error(`${e.message}`);
    process.exit(1);
  }

  if (!statsObj.isDirectory() || !fs.existsSync(pluginPath)) {
    utils.error(`${pluginPath} is not a valid path`);
    process.exit(1);
  }

  const packageJson = require(path.join(pluginPath, 'package.json'));
  if (!packageJson) {
    utils.error('Cannot find package.json file');
    process.exit(1);
  }

  const pluginName = packageJson.name;
  if (!pluginName) {
    utils.error('Your plugin has no name. Please add name in package.json');
    process.exit(1);
  }
  validatePluginName(pluginName);

  let plugins = [];
  if (config.has('plugins')) plugins = config.get('plugins');

  if (isPluginInstalled(pluginName)) {
    throw `${pluginName} is already installed!`;
  }

  try {
    await runNpm(['link'], pluginPath);
    await runNpm(['install', pluginPath], NEU_ROOT);

    if (!plugins.includes(pluginName)) {
      plugins.push(pluginName);
      config.set('plugins', plugins);
    }
  } catch (e) {
    throw e.stderr || e;
  }
};



module.exports.removeTest = async (pluginPath) => {
  let pluginName, packageJson, statsObj;

  try {
    statsObj = fs.statSync(pluginPath);
  } catch (e) {
    pluginName = pluginPath;
  }

  if (!pluginName && (!statsObj || !statsObj.isDirectory() || !fs.existsSync(pluginPath))) {
    utils.error(`${pluginPath} is not a valid file path`);
    process.exit(1);
  } else {
    packageJson = require(path.join(pluginPath, 'package.json'));
    if (!packageJson) {
      utils.error('Cannot find package.json file');
      process.exit(1);
    }

    pluginName = packageJson.name;
    if (!pluginName) {
      utils.error('Your plugin has no name. Please add name in package.json');
      process.exit(1);
    }
  }

  let plugins = [];
  if (config.has('plugins')) plugins = config.get('plugins');

  if (!plugins.includes(pluginName)) {
    throw `Unable to find ${pluginName}!`;
  }

  try {
    validatePluginName(pluginName);
    await runNpm(['rm', '-g', pluginName]);
    await runNpm(['uninstall', pluginName], NEU_ROOT);

    plugins.splice(plugins.indexOf(pluginName), 1);
    config.set('plugins', plugins);
  } catch (e) {
    throw e.stderr || e;
  }
};


module.exports.remove = (pluginName, uninstallSuccessCallback) => {
    return new Promise((resolve, reject) => {
        try {
            validatePluginName(pluginName);
        }
        catch (err) {
            return reject(err.message);
        }
        let plugins = [];
        if(config.has('plugins'))
            plugins = config.get('plugins');
        if(plugins.includes(pluginName)) {
            runNpm(['uninstall', '--save', pluginName], NEU_ROOT)
                .then(() => {
                    plugins.splice(plugins.indexOf(pluginName), 1);
                    config.set('plugins', plugins);
                    resolve();
                })
                .catch(reject);
        }
        else {
            reject(`Unable to find ${pluginName}!`);
        }
    });
};



module.exports.list = () => {
    if(!config.has('plugins'))
        return;
    for(let plugin of config.get('plugins'))
        console.log(plugin);
}

module.exports.add = add;
