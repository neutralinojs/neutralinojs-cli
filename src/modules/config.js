const editJsonFile = require('edit-json-file');
const constants = require('../constants');

const getConfigFile = () => {
    const separator = process.argv.indexOf('--');
    const args = separator === -1 ? process.argv : process.argv.slice(0, separator);
    const argIndex = args.indexOf('--config-file');
    if (argIndex !== -1 && args[argIndex + 1]) {
        return args[argIndex + 1];
    }
    return constants.files.configFile;
};

module.exports.update = (key, value) => {
    let file = editJsonFile(getConfigFile());
    file.set(key, value);
    file.save();
};

module.exports.get = () => {
    let file = editJsonFile(getConfigFile());
    return file.get();
};
