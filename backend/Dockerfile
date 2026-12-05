# Build
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q dependency:go-offline
COPY src ./src
RUN mvn -q -DskipTests package

# Run
FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /app/target/open-place-api-1.0.0.jar app.jar
ENV SPRING_PROFILES_ACTIVE=supabase
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
