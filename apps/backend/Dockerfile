FROM maven:3.9.9-eclipse-temurin-21 AS build

WORKDIR /workspace
COPY pom.xml mvnw ./
COPY .mvn .mvn
RUN chmod +x mvnw
COPY src src
RUN ./mvnw -DskipTests package

FROM eclipse-temurin:21-jre-jammy

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system gymgirl \
    && useradd --system --gid gymgirl --no-create-home gymgirl

WORKDIR /app
COPY --from=build /workspace/target/gym-girl-be-*.jar app.jar

USER gymgirl
EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
