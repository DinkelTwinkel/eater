// Require the necessary discord.js classes
const fs = require('fs');
const { Client, Events, GatewayIntentBits, ActivityType, PermissionsBitField, Partials } = require('discord.js');
const { token, mongourl } = require('./keys.json');
const lurkHour = 24 * 7;

// Create a new client instance
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessageReactions, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildVoiceStates], partials: [
  Partials.Channel,
  Partials.Message,
  Partials.Reaction,
  Partials.User,
] });

const mongoose = require('mongoose');

  mongoose.connect(mongourl, { useNewUrlParser: true, useUnifiedTopology: true })
    .then(() => console.log('connected to mayoDB'))
    .catch((err) => console.log(err));

// When the client is ready, run this code (only once)
// We use 'c' for the event parameter to keep it separate from the already defined 'client'

const registerCommands = require ('./registerCommands');
// const campfireVCs = require('./patterns/campfireVCs');
registerCommands;

client.once(Events.ClientReady, async c => {

	console.log(`Ready! Logged in as ${c.user.tag}`);
  client.user.setPresence( { status: "away" });

  //campfireVCs(client);
    
});

client.on(Events.MessageCreate, async (message) => {

  // if (Math.random() < 0.05) {
  //   message.reply(`You need to suck me off real quick, I'll recover instanteously`)
  // }

  if (message.content.startsWith('!')) {
      console.log('commandDetected');
      // Extract the command and any arguments
      const args = message.content.slice(1).trim().split(/ +/);
      const command = args.shift().toLowerCase();
  
      // Check the command and respond

      if (command === 'tam') {
        if (Math.random() > 0.05) return;
        setTimeout(async () => {
          message.channel.send ('oh baby u sing so good');
          setTimeout(async () => {
            //message.channel.send ('I want to have fuck with you');
            setTimeout(async () => {
              message.channel.send ('ok');
              setTimeout(async () => {
                message.channel.send ('https://tenor.com/view/kisses-bromance-sweet-gif-15130545');
              }, 1000 * 2);
            }, 1000 * 2);
          }, 1000 * 1);
        }, 1000 * 5);
      }

      if (command === 'facebook') {
        message.channel.send ('so tam when are we becoming facebook official?');
        setTimeout(async () => {
          message.channel.send ('???');
        }, 1000 * 3);
      }

      if (command === 'annoyjairus') {
        const target = await message.guild.members.fetch('185261455208218624');
        target.send ('Hey baby');
        setTimeout(async () => {
          target.send ('I want to have fuck with you');
          target.send ('I want to have fuck with you');
          target.send ('my queen');
          if (Math.random() > 0.5) {
            setTimeout(async () => {
              target.send ('youre so hot');
              if (Math.random() > 0.3) {
                setTimeout(async () => {
                  target.send ('https://tenor.com/view/loeya-kissing-makeout-making-out-kiss-gif-24896449');
                  if (Math.random() > 0.5) {
                    setTimeout(async () => {
                      target.send ('my queen');
                    }, 1000 * 1);
                  }
                }, 1000 * 1);
              }
            }, 1000 * 1);
          }
        }, 1000 * 3);
      }

      if (command === 'goon') {
        message.channel.send ('you can say that again');
        deleteMessage (message);
      }

      if (command === 'suck') {
        message.channel.send(`You need to suck me off real quick, I'll recover instanteously`)
        deleteMessage (message);
      }

      if (command === 'tetris') {
        message.channel.send ('https://cdn.discordapp.com/attachments/1183979706329092238/1326052855861219338/baby-burning-while-mommy-uses-the-computer.png?ex=677e0675&is=677cb4f5&hm=5f9728112d2044c91708678afe7458180589ddea91423d6d945808c3dcb8d598&');
        message.channel.send ('not now mommys gotta make it to museum');
        deleteMessage (message);
      }

      if (command === 'childsupport') {
        message.channel.send (`I ain't paying dat`);
        setTimeout(async () => {
          message.channel.send ('no u stinkin gold diggin ho');
          setTimeout(async () => {
            message.channel.send ('# Jairusbot has left the server');
            //message.guild.leave();
          }, 1000 * 1);
        }, 1000 * 3);
      }
      
    function deleteMessage (message) {
      try {
        message.delete();
      }
      catch (err) {
        console.log (err);
      }
    }
    }
})

// Define a collection to store your commands
client.commands = new Map();

// Read the command files and register them
const commandFiles = fs.readdirSync('./commands').filter((file) => file.endsWith('.js'));

for (const file of commandFiles) {
  const command = require(`./commands/${file}`);
  client.commands.set(command.data.name, command);
}

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isCommand()) return;

  const { commandName } = interaction;

  const command = client.commands.get(commandName);

  if (!command) return;

  try {
    await command.execute(interaction, client);
  }
  catch (error) {
    console.error(error);
    await interaction.reply({ content: 'There was an error executing this command.', ephemeral: true });
  }
});

// Log in to Discord with your client's token

client.login(token);