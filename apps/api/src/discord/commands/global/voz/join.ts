import { Injectable } from '@nestjs/common';
import { Context, SlashCommand, SlashCommandContext } from 'necord';
import { joinVoiceChannel } from '@discordjs/voice';
import { GuildMember, MessageFlags } from 'discord.js';
import { DISCORD_VOICE_GUILDS } from '../../../_main/discord.config';

@Injectable()
export class JoinCommand {
  @SlashCommand({
    name: 'join',
    description: 'Mete al bot en tu canal de voz para que lea el chat',
    guilds: DISCORD_VOICE_GUILDS,
  })
  public async onJoin(@Context() [interaction]: SlashCommandContext) {
    const channel = (interaction.member as GuildMember).voice.channel;
    if (!channel) {
      return interaction.reply({
        content: 'Entra primero en un canal de voz.',
        flags: MessageFlags.Ephemeral,
      });
    }

    // joinVoiceChannel does not fail without these: it just never connects.
    const mine = channel.permissionsFor(interaction.client.user);
    const missing = [
      !mine?.has('ViewChannel') && 'Ver canal',
      !mine?.has('Connect') && 'Conectar',
      !mine?.has('Speak') && 'Hablar',
    ].filter(Boolean);
    if (missing.length > 0) {
      return interaction.reply({
        content: `No puedo leer en ${channel.name}. Me falta permiso para: ${missing.join(', ')}.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    joinVoiceChannel({
      channelId: channel.id,
      guildId: channel.guild.id,
      adapterCreator: channel.guild.voiceAdapterCreator,
    });

    await interaction.reply(`Ya estoy en ${channel.name}`);
  }
}
