const creator = require('../modules/creator');
const utils = require('../utils');

module.exports.register = (program) => {
    const createCommand = program
        .command('create <binaryName>')
        .description('creates an app based on template (neutralinojs/neutralinojs-minimal by default)')
        .option('-t, --template [template]')
        .addHelpText('after', '\nExample:\n  neu create my_app');

    createCommand
        .exitOverride(error => {
            if (error.code === 'commander.missingArgument') {
                createCommand.outputHelp({ error: true });
            }
            process.exit(error.exitCode);
        })
        .action(async (binaryName, command) => {
            await creator.createApp(binaryName, command.template);
            utils.showArt();
        });
}

