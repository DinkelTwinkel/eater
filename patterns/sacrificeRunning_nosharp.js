const Sacrifice = require('../models/SacrificeSchema');
const Currency = require('../models/currency');
const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');

// This is a fallback version without image processing if sharp installation fails
// It will still consume images but without the visual cutting effect

module.exports = async (guild, channel) => {
    try {
        // Get or create sacrifice data
        let sacrificeData = await Sacrifice.findOne({ guildId: guild.id });
        
        if (!sacrificeData) {
            sacrificeData = await Sacrifice.create({ 
                guildId: guild.id,
                sacrificeChannelId: channel.id 
            });
        }

        // Check if already sacrificing
        if (sacrificeData.isSacrificing) {
            console.log(`Sacrifice already in progress for guild ${guild.id}`);
            return false;
        }

        // Lock the sacrifice
        sacrificeData.isSacrificing = true;
        sacrificeData.sacrificeChannelId = channel.id;
        sacrificeData.contributors = [];
        sacrificeData.totalMessagesConsumed = 0;
        sacrificeData.totalImagesConsumed = 0;
        await sacrificeData.save();

        console.log(`Starting sacrifice in channel ${channel.name} (${channel.id})`);

        // Lock the channel - prevent users from sending messages
        await channel.permissionOverwrites.edit(guild.roles.everyone, {
            SendMessages: false,
            SendMessagesInThreads: false,
            CreatePublicThreads: false,
            CreatePrivateThreads: false
        });

        // Check for existing consumption message or create new one
        let consumptionMessage;
        if (sacrificeData.consumptionMessageId) {
            try {
                consumptionMessage = await channel.messages.fetch(sacrificeData.consumptionMessageId);
            } catch (err) {
                console.log('Consumption message not found, creating new one');
            }
        }
        
        if (!consumptionMessage) {
            consumptionMessage = await channel.send("🔥 **THE VOID HUNGERS** 🔥\n*Offerings will be consumed here...*");
            sacrificeData.consumptionMessageId = consumptionMessage.id;
            await sacrificeData.save();
        }

        // Check for existing embed message or create new one
        let embedMessage;
        if (sacrificeData.embedMessageId) {
            try {
                embedMessage = await channel.messages.fetch(sacrificeData.embedMessageId);
            } catch (err) {
                console.log('Embed message not found, creating new one');
            }
        }

        if (!embedMessage) {
            const initialEmbed = new EmbedBuilder()
                .setTitle('🔥 Sacrifice Ritual in Progress')
                .setDescription('The void begins to consume...')
                .setColor('#FF0000')
                .addFields(
                    { name: 'Status', value: '⏳ Consuming offerings...', inline: false },
                    { name: 'Messages Consumed', value: '0', inline: true },
                    { name: 'Images Consumed', value: '0', inline: true }
                )
                .setTimestamp();
            
            embedMessage = await channel.send({ embeds: [initialEmbed] });
            sacrificeData.embedMessageId = embedMessage.id;
            await sacrificeData.save();
        }

        // Fetch all messages in the channel (excluding our sacred messages)
        let allMessages = [];
        let lastMessageId = sacrificeData.lastProcessedMessageId || null;
        let fetchedMessages;

        do {
            const options = { limit: 100 };
            if (lastMessageId) {
                options.after = lastMessageId;
            }

            fetchedMessages = await channel.messages.fetch(options);
            const filtered = Array.from(fetchedMessages.values()).filter(msg => 
                msg.id !== consumptionMessage.id && 
                msg.id !== embedMessage.id &&
                msg.id !== sacrificeData.summaryMessageId
            );
            allMessages = allMessages.concat(filtered);
            
            if (fetchedMessages.size > 0) {
                lastMessageId = fetchedMessages.first().id;
            }
        } while (fetchedMessages.size === 100);

        // Sort messages oldest to newest for consumption
        allMessages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);

        // Process each message
        for (const message of allMessages) {
            // Skip bot messages (delete but don't consume)
            if (message.author.bot) {
                try {
                    await message.delete();
                    await delay(500);
                } catch (err) {
                    console.log(`Failed to delete bot message: ${err}`);
                }
                continue;
            }

            // Track contributor
            let contributor = sacrificeData.contributors.find(c => c.userId === message.author.id);
            if (!contributor) {
                contributor = {
                    userId: message.author.id,
                    username: message.author.username,
                    contributions: 0,
                    reward: 0,
                    rewarded: false
                };
                sacrificeData.contributors.push(contributor);
            }

            // Check for thread and consume it first
            if (message.hasThread) {
                const thread = message.thread;
                const threadMessages = await thread.messages.fetch({ limit: 100 });
                
                for (const [, threadMsg] of threadMessages) {
                    if (!threadMsg.author.bot) {
                        contributor.contributions += 1; // 1 coin per thread message
                    }
                    try {
                        await threadMsg.delete();
                        await delay(500);
                    } catch (err) {
                        console.log(`Failed to delete thread message: ${err}`);
                    }
                }
                
                // Delete the thread
                try {
                    await thread.delete();
                } catch (err) {
                    console.log(`Failed to delete thread: ${err}`);
                }
            }

            // Count reactions (exclude self-reactions)
            const reactions = message.reactions.cache;
            let reactionCount = 0;
            for (const [, reaction] of reactions) {
                const users = await reaction.users.fetch();
                reactionCount += users.filter(user => user.id !== message.author.id).size;
            }
            contributor.contributions += reactionCount;

            // Process message based on type
            if (message.attachments.size > 0) {
                // Image message - simplified version without sharp
                await consumeImageSimple(message, consumptionMessage, contributor);
                sacrificeData.totalImagesConsumed += message.attachments.size;
            } else {
                // Text message
                await consumeText(message, consumptionMessage, contributor);
            }
            
            sacrificeData.totalMessagesConsumed++;
            
            // Update progress embed
            const progressEmbed = new EmbedBuilder()
                .setTitle('🔥 Sacrifice Ritual in Progress')
                .setDescription(`Consuming offering from ${message.author.username}...`)
                .setColor('#FF0000')
                .addFields(
                    { name: 'Status', value: '⏳ Consuming offerings...', inline: false },
                    { name: 'Messages Consumed', value: sacrificeData.totalMessagesConsumed.toString(), inline: true },
                    { name: 'Images Consumed', value: sacrificeData.totalImagesConsumed.toString(), inline: true },
                    { name: 'Contributors', value: sacrificeData.contributors.length.toString(), inline: true }
                )
                .setTimestamp();
            
            await embedMessage.edit({ embeds: [progressEmbed] });

            // Delete original message
            try {
                await message.delete();
            } catch (err) {
                console.log(`Failed to delete message: ${err}`);
            }

            // Save progress
            sacrificeData.lastProcessedMessageId = message.id;
            await sacrificeData.save();
        }

        // Create summary embed
        const summaryEmbed = new EmbedBuilder()
            .setTitle('📊 Sacrifice Summary')
            .setDescription('Calculating rewards...')
            .setColor('#FFD700')
            .setTimestamp();

        let summaryFields = sacrificeData.contributors.map(c => ({
            name: c.username,
            value: '[calculating...]',
            inline: true
        }));

        summaryEmbed.addFields(summaryFields);

        let summaryMessage;
        if (sacrificeData.summaryMessageId) {
            try {
                summaryMessage = await channel.messages.fetch(sacrificeData.summaryMessageId);
                await summaryMessage.edit({ embeds: [summaryEmbed] });
            } catch (err) {
                summaryMessage = await channel.send({ embeds: [summaryEmbed] });
                sacrificeData.summaryMessageId = summaryMessage.id;
            }
        } else {
            summaryMessage = await channel.send({ embeds: [summaryEmbed] });
            sacrificeData.summaryMessageId = summaryMessage.id;
        }

        // Calculate and reveal rewards
        for (let i = 0; i < sacrificeData.contributors.length; i++) {
            const contributor = sacrificeData.contributors[i];
            
            // Roll reward (1 to total contributions)
            const reward = Math.floor(Math.random() * contributor.contributions) + 1;
            contributor.reward = reward;
            contributor.rewarded = true;

            // Update currency atomically
            await Currency.findOneAndUpdate(
                { userId: contributor.userId, guildId: guild.id },
                { $inc: { balance: reward } },
                { upsert: true }
            );

            // Update summary embed
            summaryFields[i].value = `Offerings: ${contributor.contributions}\n🪙 Reward: **${reward} coins**`;
            summaryEmbed.setFields(summaryFields);
            await summaryMessage.edit({ embeds: [summaryEmbed] });
            
            await delay(500);
        }

        // Final message
        await channel.send("*Burp* 🔥 That was tasty! See you tomorrow same time...");

        // Update final embed
        const finalEmbed = new EmbedBuilder()
            .setTitle('✅ Sacrifice Complete')
            .setDescription('The void has been satisfied... for now.')
            .setColor('#00FF00')
            .addFields(
                { name: 'Total Messages', value: sacrificeData.totalMessagesConsumed.toString(), inline: true },
                { name: 'Total Images', value: sacrificeData.totalImagesConsumed.toString(), inline: true },
                { name: 'Total Contributors', value: sacrificeData.contributors.length.toString(), inline: true }
            )
            .setTimestamp();
        
        await embedMessage.edit({ embeds: [finalEmbed] });

        // Clear consumption message
        await consumptionMessage.edit("🔥 **THE VOID RESTS** 🔥\n*Until next time...*");

        // Unlock the channel
        await channel.permissionOverwrites.edit(guild.roles.everyone, {
            SendMessages: null,
            SendMessagesInThreads: null,
            CreatePublicThreads: null,
            CreatePrivateThreads: null
        });

        // Update sacrifice data
        sacrificeData.isSacrificing = false;
        sacrificeData.lastSacrificeTime = new Date();
        
        // Set next sacrifice time (24 hours)
        const nextTime = new Date();
        nextTime.setHours(nextTime.getHours() + 24);
        sacrificeData.nextSacrificeTime = nextTime;
        
        await sacrificeData.save();

        console.log(`Sacrifice complete in channel ${channel.name}. Consumed ${sacrificeData.totalMessagesConsumed} messages.`);
        return true;

    } catch (error) {
        console.error(`Error during sacrifice: ${error}`);
        
        // Attempt to unlock the channel on error
        try {
            await channel.permissionOverwrites.edit(guild.roles.everyone, {
                SendMessages: null,
                SendMessagesInThreads: null,
                CreatePublicThreads: null,
                CreatePrivateThreads: null
            });
            
            const sacrificeData = await Sacrifice.findOne({ guildId: guild.id });
            if (sacrificeData) {
                sacrificeData.isSacrificing = false;
                await sacrificeData.save();
            }
        } catch (unlockError) {
            console.error(`Failed to unlock channel after error: ${unlockError}`);
        }

        return false;
    }
};

// Helper function to consume text message
async function consumeText(message, consumptionMessage, contributor) {
    const originalText = `**${message.author.username}:** ${message.content}`;
    let currentText = originalText;
    
    // Add base contribution
    contributor.contributions += 1;
    
    // Edit consumption message to show the text
    await consumptionMessage.edit(`🔥 **CONSUMING** 🔥\n${currentText}`);
    await delay(2000);
    
    // Gradually remove characters (5 stages)
    for (let i = 0; i < 5; i++) {
        const removeAmount = Math.floor(currentText.length / (5 - i));
        currentText = currentText.substring(0, currentText.length - removeAmount);
        
        if (currentText.length > 0) {
            await consumptionMessage.edit(`🔥 **CONSUMING** 🔥\n${currentText}...`);
            await delay(2000);
        }
    }
    
    await consumptionMessage.edit("🔥 **THE VOID HUNGERS** 🔥\n*Offering consumed...*");
}

// Simplified image consumption without sharp
async function consumeImageSimple(message, consumptionMessage, contributor) {
    const attachment = message.attachments.first();
    
    // Show the image being consumed with text stages
    const stages = [
        "🔥 **DEVOURING IMAGE** 🔥\n*The void takes its first bite...*",
        "🔥 **DEVOURING IMAGE** 🔥\n*Crunch... The image weakens...*",
        "🔥 **DEVOURING IMAGE** 🔥\n*The colors fade as consumption continues...*",
        "🔥 **DEVOURING IMAGE** 🔥\n*Almost gone... Just fragments remain...*",
        "🔥 **DEVOURING IMAGE** 🔥\n*The final bite... Nothing remains...*"
    ];
    
    // Show original image first
    await consumptionMessage.edit({
        content: stages[0],
        files: [attachment.url]
    });
    await delay(2000);
    
    // Go through consumption stages (text only, since we can't process the image)
    for (let i = 1; i < stages.length; i++) {
        await consumptionMessage.edit(stages[i]);
        
        // Add random coins (1-3 per stage)
        contributor.contributions += Math.floor(Math.random() * 3) + 1;
        
        await delay(2000);
    }
    
    await consumptionMessage.edit("🔥 **THE VOID HUNGERS** 🔥\n*Image devoured...*");
}

// Helper delay function
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
