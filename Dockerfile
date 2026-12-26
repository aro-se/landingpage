FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.conf /etc/nginx/security-headers.conf
COPY index.html 404.html style.css favicon.svg robots.txt sitemap.xml og.jpg /usr/share/nginx/html/
COPY boot.js main.js cloud.js forms.js land.js /usr/share/nginx/html/
COPY fonts/ /usr/share/nginx/html/fonts/
COPY logos/ /usr/share/nginx/html/logos/
EXPOSE 80
