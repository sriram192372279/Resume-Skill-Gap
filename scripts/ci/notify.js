const fs = require('fs');
const path = require('path');
const https = require('https');

// Read args
const args = process.argv.slice(2);
const statusArgIndex = args.indexOf('--status');
const status = statusArgIndex !== -1 && statusArgIndex < args.length - 1 ? args[statusArgIndex + 1] : 'SUCCESS';

// Read Git details from env
const repo = process.env.GITHUB_REPOSITORY || 'sriram192372279/SKILL-GAP-APP';
const branch = process.env.GITHUB_REF_NAME || 'main';
const runId = process.env.GITHUB_RUN_ID || '12345';
const workflow = process.env.GITHUB_WORKFLOW || 'E2E Pipeline';

const slackWebhook = process.env.SLACK_WEBHOOK;
const discordWebhook = process.env.DISCORD_WEBHOOK;
const teamsWebhook = process.env.TEAMS_WEBHOOK;

const isSuccess = status.toUpperCase() === 'SUCCESS';
const color = isSuccess ? '#10b981' : '#ef4444';
const emoji = isSuccess ? '✅' : '❌';
const messageText = `${emoji} *Skill Gap CI/CD Pipeline - ${status}*
*Repository:* \`${repo}\`
*Branch:* \`${branch}\`
*Workflow:* \`${workflow}\`
*Run:* <https://github.com/${repo}/actions/runs/${runId}|View Run Details>`;

function postRequest(url, data) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const options = {
      hostname: urlObj.hostname,
      port: 443,
      path: urlObj.pathname + urlObj.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(JSON.stringify(data))
      }
    };
    
    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => resolve({ statusCode: res.statusCode, body }));
    });
    
    req.on('error', err => reject(err));
    req.write(JSON.stringify(data));
    req.end();
  });
}

async function sendNotifications() {
  console.log(`Sending notifications for pipeline status: ${status}...`);

  // 1. SLACK
  if (slackWebhook) {
    console.log('Sending Slack notification...');
    try {
      const payload = {
        attachments: [
          {
            color: color,
            title: `Skill Gap CI/CD Status: ${status}`,
            text: messageText,
            ts: Math.floor(Date.now() / 1000)
          }
        ]
      };
      await postRequest(slackWebhook, payload);
      console.log('Slack notification sent successfully.');
    } catch (err) {
      console.error('Slack error:', err.message);
    }
  } else {
    console.log('No Slack webhook configured (mock dispatch logged).');
  }

  // 2. DISCORD
  if (discordWebhook) {
    console.log('Sending Discord notification...');
    try {
      const payload = {
        embeds: [
          {
            title: `Skill Gap CI/CD Status: ${status}`,
            description: messageText.replace(/\*/g, '**'), // Convert Slack markdown bold to standard markdown
            color: parseInt(color.replace('#', ''), 16),
            timestamp: new Date().toISOString()
          }
        ]
      };
      await postRequest(discordWebhook, payload);
      console.log('Discord notification sent successfully.');
    } catch (err) {
      console.error('Discord error:', err.message);
    }
  } else {
    console.log('No Discord webhook configured (mock dispatch logged).');
  }

  // 3. TEAMS
  if (teamsWebhook) {
    console.log('Sending MS Teams notification...');
    try {
      const payload = {
        '@type': 'MessageCard',
        '@context': 'http://schema.org/extensions',
        themeColor: color.replace('#', ''),
        summary: `Skill Gap CI/CD Status: ${status}`,
        sections: [
          {
            activityTitle: `Skill Gap CI/CD Status: ${status}`,
            activitySubtitle: `Workflow: ${workflow}`,
            facts: [
              { name: 'Repository', value: repo },
              { name: 'Branch', value: branch },
              { name: 'Status', value: status }
            ],
            markdown: true
          }
        ]
      };
      await postRequest(teamsWebhook, payload);
      console.log('MS Teams notification sent successfully.');
    } catch (err) {
      console.error('MS Teams error:', err.message);
    }
  } else {
    console.log('No MS Teams webhook configured (mock dispatch logged).');
  }
}

sendNotifications().then(() => {
  console.log('Notification check complete.');
  process.exit(0);
});
