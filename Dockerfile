FROM maven:3.9-eclipse-temurin-17 AS build
COPY backend /src
RUN mvn -q -f /src/pom.xml clean package
FROM tomcat:10.1-jre17
RUN apt-get update && apt-get install -y --no-install-recommends fonts-noto-core fontconfig && rm -rf /var/lib/apt/lists/*
COPY --from=build /src/target/maha-digital-kisan.war /usr/local/tomcat/webapps/ROOT.war
