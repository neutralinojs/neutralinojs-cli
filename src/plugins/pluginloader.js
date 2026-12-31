const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);
const package = require('../../package.json');
const NEU_ROOT = path.join(__dirname, '../../');
const Configstore = require('configstore');
const config = new Configstore(package.name);
const utils = require('../utils');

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
        let plugins = [];
        if(config.has('plugins'))
            plugins = config.get('plugins');
        if(!isPluginInstalled(pluginName)) {
            exec(`npm install ${pluginName}`, { cwd: NEU_ROOT }, (err, stdout, stderr) => {
                if(err) {
                    return reject(stderr);
                }
                if(!plugins.includes(pluginName)) {
                    plugins.push(pluginName);
                    config.set('plugins', plugins);
                }
                resolve();
            });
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
  // require() and npm (run from NEU_ROOT) both need an absolute path
  pluginPath = path.resolve(pluginPath);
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

  let plugins = [];
  if (config.has('plugins')) plugins = config.get('plugins');

  if (isPluginInstalled(pluginName)) {
    throw `${pluginName} is already installed!`;
  }

  try {
    await execAsync('npm link', { cwd: pluginPath });
    await execAsync(`npm install "${pluginPath}"`, { cwd: NEU_ROOT });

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
    // a folder needs an absolute path, a plugin name must stay a module name
    packageJson = require(statsObj
      ? path.resolve(pluginPath, 'package.json')
      : path.join(pluginPath, 'package.json'));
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
    
    await execAsync(`npm rm -g ${pluginName}`);

    await execAsync(`cd ${NEU_ROOT} && npm uninstall ${pluginName}`);

    plugins.splice(plugins.indexOf(pluginName), 1);
    config.set('plugins', plugins);
  } catch (e) {
    throw e.stderr || e;
  }
};


module.exports.remove = (pluginName, uninstallSuccessCallback) => {
    return new Promise((resolve, reject) => {
        let plugins = [];
        if(config.has('plugins'))
            plugins = config.get('plugins');
        if(plugins.includes(pluginName)) {
            exec(`npm uninstall --save ${pluginName}`, { cwd: NEU_ROOT }, (err, stdout, stderr) => {
                if (err) {
                    reject(stderr);
                }
                else {
                    plugins.splice(plugins.indexOf(pluginName), 1);
                    config.set('plugins', plugins);
                    resolve();
                }
            });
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
